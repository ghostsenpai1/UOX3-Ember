// AoS bulk orders. Group definitions, offer rates and point reward tables are shard data.
var config = null;
var attemptedLoad = false;
function IsAosBodEra()
{
    return EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum("aos");
}
function LoadBulkOrders()
{
    if (attemptedLoad) return config;
    attemptedLoad = true;
    var file = new UOXCFile(), opened = false, contents = "";
    try
    {
        file.Open("bulk_orders.json","r","crafting",true);
        if (file.Length() < 0) throw new Error("File unavailable");
        opened = true;
        while (!file.EOF())
        {
            var line = file.ReadUntil("\n");
            if (line != null) contents += line;
        }
        var parsed = JSON.parse(contents.replace(/^\uFEFF/,"").replace(/\u00FF/g,"").replace(/\u00A0/g," ").trim());
        if (!parsed.smith || !parsed.tailor || !Array.isArray(parsed.quantities) || !Array.isArray(parsed.quantityPoints) ||
            parsed.quantities.length != parsed.quantityPoints.length || !parsed.quantities.length ||
            !Number.isFinite(parsed.largeChanceDivisor) || parsed.largeChanceDivisor <= 0 ||
            !Number.isFinite(parsed.largeMaxChance) || parsed.largeMaxChance < 0 || parsed.largeMaxChance > 1)
            throw new Error("Missing bulk order tables");
        [parsed.smith,parsed.tailor].forEach(function(trade)
        {
            if (!Array.isArray(trade.groups) || !Array.isArray(trade.smallRecipes) || !Array.isArray(trade.gold) ||
                !Array.isArray(trade.rewards) || !Array.isArray(trade.materialHues) || !Array.isArray(trade.materialWeights) ||
                !Array.isArray(trade.materialPoints) || trade.materialWeights.length != trade.materialHues.length)
                throw new Error("Invalid trade configuration");
            trade.groups.forEach(function(group)
            {
                if (!Array.isArray(group.recipes) || !group.recipes.length || group.recipes.length > 30 ||
                    new Set(group.recipes).size != group.recipes.length) throw new Error("Invalid large order group");
            });
        });
        config = parsed;
    }
    catch (error) { Console.Error("Bulk orders: jsdata/crafting/bulk_orders.json: " + error); }
    finally { if (opened) file.Close(); file.Free(); }
    return config;
}
function Trade(type)
{
    var data = LoadBulkOrders();
    return data ? type == 1 ? data.smith : type == 2 ? data.tailor : null : null;
}
function MaterialName(type,hue)
{
    if (!hue) return type == 1 ? "Iron" : "Regular material";
    return TriggerEvent(4041,"CraftMaterialName",type == 1 ? 7 : 34,hue) || "Unknown material";
}
function WeightedChoice(entries,weight)
{
    var total = entries.reduce(function(sum,entry) { return sum + Math.max(0,weight(entry)); },0);
    if (!total) return null;
    var roll = Math.random()*total;
    for (var i = 0; i < entries.length; i++)
    {
        roll -= Math.max(0,weight(entries[i]));
        if (roll < 0) return entries[i];
    }
    return entries[entries.length-1];
}
function EligibleRecipe(user,id,exceptional)
{
    var entry = CreateEntries[id];
    if (!entry || !entry.skills.length || !entry.resources.length) return false;
    var chance = GetAosCraftChances(user,id);
    return chance && chance[exceptional ? 1 : 0] > 0;
}
function CanUseSpecialMaterial(type,id)
{
    if (type == 1) return id <= 19 || (id >= 45 && id <= 49);
    return id >= 163 && id <= 185 && TriggerEvent(4041,"IsLeatherRecipe",CreateEntries[id]);
}
function PickMaterial(user,type,trade)
{
    var candidates = [];
    for (var i = 0; i < trade.materialHues.length; i++)
        if (TriggerEvent(4041,"CheckMaterialSkill",user,trade.skill,trade.materialHues[i]))
            candidates.push(i);
    var index = WeightedChoice(candidates,function(i) { return trade.materialWeights[i]; });
    return index == null ? 0 : trade.materialHues[index];
}
function OfferOrder(user,vendor)
{
    var data = LoadBulkOrders(), type = Number(vendor.GetTag("bodType")), trade = Trade(type);
    if (!IsAosBodEra() || !data || !trade || !user.socket || user.dead || !user.InRange(vendor,8) ||
        !TriggerEvent(4041,"LoadAosCraftConfig")) return false;
    var skill = user.skills[trade.skill], subtype = Number(vendor.GetTag("bodSubtype"));
    if (skill <= 0) return false;
    var exceptional = skill >= 700 && Math.random() < Math.min(1,(skill+800)/2000);
    var amount = data.quantities[RandomNumber(0,data.quantities.length-1)];
    if (skill >= 700 && RandomNumber(0,3) == 0) amount = 20;
    var candidates = trade.groups.filter(function(group)
    {
        if (type == 1 && ((subtype == 1 && group.material) || (subtype == 2 && !group.material))) return false;
        return group.recipes.every(function(id) { return EligibleRecipe(user,id,exceptional); });
    });
    var large = skill >= data.largeMinSkill && candidates.length && Math.random() < Math.min(data.largeMaxChance,(skill-700)/data.largeChanceDivisor);
    var offer = {type:type, quantity:amount, exceptional:exceptional, material:0, vendor:vendor.serial, expires:GetCurrentClock()+120000};
    if (large)
    {
        var group = candidates[RandomNumber(0,candidates.length-1)];
        offer.group = group.name;
        offer.recipes = group.recipes;
        if (group.material) offer.material = PickMaterial(user,type,trade);
    }
    else
    {
        var recipes = trade.smallRecipes.filter(function(id)
        {
            if (type == 1 && ((subtype == 1 && CanUseSpecialMaterial(type,id)) || (subtype == 2 && !CanUseSpecialMaterial(type,id)))) return false;
            return EligibleRecipe(user,id,exceptional);
        });
        if (!recipes.length && exceptional)
        {
            offer.exceptional = false;
            recipes = trade.smallRecipes.filter(function(id)
            {
                if (type == 1 && ((subtype == 1 && CanUseSpecialMaterial(type,id)) || (subtype == 2 && !CanUseSpecialMaterial(type,id)))) return false;
                return EligibleRecipe(user,id,false);
            });
        }
        if (!recipes.length) return false;
        var id = recipes[RandomNumber(0,recipes.length-1)];
        offer.recipes = [id];
        if (CanUseSpecialMaterial(type,id)) offer.material = PickMaterial(user,type,trade);
    }
    // Apply the existing vendor cooldown when the order is offered to prevent rerolling it.
    TriggerEvent(3214,"SetBODAcceptanceCooldown",user,type);
    user.SetTempTag("AosBodOffer",JSON.stringify(offer));
    user.SetTempTag("AosLargeBodSerial",null);
    ShowOrder(user,offer,null);
    return true;
}
function ReadOffer(user)
{
    try { return JSON.parse(String(user.GetTempTag("AosBodOffer") || "null")); }
    catch (error) { return null; }
}
function GetGroup(deed)
{
    var trade = Trade(Number(deed.GetTag("bodType")));
    if (!trade) return null;
    return trade.groups.find(function(group) { return group.name == deed.GetTag("largeGroup"); }) || null;
}
function FullMask(group) { return (1 << group.recipes.length)-1; }
function LargeComplete(deed)
{
    var group = GetGroup(deed);
    return !!(group && deed.GetTag("init") && Number(deed.GetTag("amountMax")) > 0 &&
        Number(deed.GetTag("largeMask")) == FullMask(group));
}
function ShowOrder(user,order,deed)
{
    var recipes = order.recipes, g = new Gump, height = 150+recipes.length*24;
    g.AddPage(0); g.AddBackground(25,10,430,height,5054);
    g.AddTiledGump(33,20,414,height-20,2624);
    g.AddCheckerTrans(33,20,414,height-20);
    g.AddText(46,28,1152,order.group ? "Large bulk order: "+order.group : "A bulk order");
    g.AddText(46,52,1152,"Amount per item: "+order.quantity);
    g.AddText(46,76,1152,(order.exceptional ? "Exceptional" : "Any quality")+" / "+MaterialName(order.type,order.material));
    for (var i = 0; i < recipes.length; i++)
    {
        var entry = CreateEntries[recipes[i]];
        if (!entry) continue;
        var y = 103+i*24;
        g.AddText(46,y,1152,entry.name);
        if (deed) g.AddText(345,y,1152,(Number(deed.GetTag("largeMask")) & (1<<i) ? order.quantity : 0)+"/"+order.quantity);
    }
    var footer = 112+recipes.length*24;
    if (!deed || !LargeComplete(deed))
    {
        g.AddButton(46,footer,4005,4007,1,0,deed ? 2 : 1);
        g.AddText(82,footer,1152,deed ? "Combine completed small order" : "Accept");
    }
    g.AddButton(346,footer,4005,4007,1,0,0);
    g.AddText(380,footer,1152,"Close");
    g.Send(user); g.Free();
}
function OpenLarge(user,deed)
{
    var group = GetGroup(deed);
    if (!group || !deed.GetTag("init")) { user.SysMessage("This bulk order has not been issued."); return; }
    user.SetTempTag("AosLargeBodSerial",deed.serial);
    user.SetTempTag("AosBodOffer",null);
    ShowOrder(user,{group:group.name,type:Number(deed.GetTag("bodType")),quantity:Number(deed.GetTag("amountMax")),
        exceptional:!!deed.GetTag("reqExceptional"),material:Number(deed.GetTag("materialColor")),recipes:group.recipes},deed);
}
function onUseChecked(user,deed)
{
    if (!IsAosBodEra() || user.dead || !user.socket || !TriggerEvent(4041,"InBackpack",user,deed)) return false;
    OpenLarge(user,deed);
    return false;
}
function onGumpPress(socket,button,data)
{
    var user = socket.currentChar;
    if (!IsAosBodEra() || user.dead) return;
    if (button == 1)
    {
        var offer = ReadOffer(user);
        user.SetTempTag("AosBodOffer",null);
        if (!offer || GetCurrentClock() > offer.expires) return;
        var vendor = CalcCharFromSer(offer.vendor);
        if (!ValidateObject(vendor) || vendor.GetTag("bodType") != offer.type || !user.InRange(vendor,8) ||
            !ValidateObject(user.pack) || user.pack.totalItemCount >= user.pack.maxItems) return;
        var prefix = offer.group ? "largebod_" : "smallbod_";
        var deed = CreateDFNItem(socket,user,prefix+(offer.type == 1 ? "blacksmith" : "tailor"),1,"ITEM",true);
        if (!ValidateObject(deed)) return;
        deed.SetTag("bodType",offer.type);
        deed.SetTag("amountMax",offer.quantity);
        deed.SetTag("amountCur",0);
        deed.SetTag("reqExceptional",offer.exceptional);
        deed.SetTag("materialColor",offer.material);
        deed.SetTag("init",true);
        if (offer.group)
        {
            deed.SetTag("largeGroup",offer.group);
            deed.SetTag("largeMask",0);
        }
        else
        {
            var entry = CreateEntries[offer.recipes[0]];
            deed.SetTag("bodMakeID",offer.recipes[0]);
            deed.SetTag("graphicID",entry.id);
            deed.SetTag("itemName",entry.name);
            deed.SetTag("bodSectionID",entry.addItem);
        }
        deed.Refresh();
        socket.SysMessage("The bulk order deed has been placed in your backpack.");
    }
    else if (button == 2)
    {
        var serial = Number(user.GetTempTag("AosLargeBodSerial"));
        if (!serial) return;
        var deed = CalcItemFromSer(serial);
        if (TriggerEvent(4041,"InBackpack",user,deed) && !LargeComplete(deed))
            socket.CustomTarget(0,"Select a completed small bulk order deed.");
    }
    else
    {
        user.SetTempTag("AosBodOffer",null);
        user.SetTempTag("AosLargeBodSerial",null);
    }
}
function onCallback0(socket,small)
{
    var user = socket.currentChar, serial = Number(user.GetTempTag("AosLargeBodSerial"));
    if (!serial || !IsAosBodEra() || user.dead) return;
    var large = CalcItemFromSer(serial);
    if (!TriggerEvent(4041,"InBackpack",user,large) || !TriggerEvent(4041,"InBackpack",user,small)) return;
    var group = GetGroup(large), quantity = Number(large.GetTag("amountMax")), mask = Number(large.GetTag("largeMask"));
    if (!group || !quantity || small.sectionID.split("_")[0] != "smallbod" || !small.GetTag("init") ||
        Number(small.GetTag("bodType")) != Number(large.GetTag("bodType")) ||
        Number(small.GetTag("amountMax")) != quantity || Number(small.GetTag("amountCur")) != quantity ||
        !!small.GetTag("reqExceptional") != !!large.GetTag("reqExceptional") ||
        Number(small.GetTag("materialColor")) != Number(large.GetTag("materialColor")))
    { socket.SysMessage("That small order does not meet this large order's requirements."); return; }
    var index = group.recipes.findIndex(function(id)
    {
        var entry = CreateEntries[id];
        return entry && entry.id == Number(small.GetTag("graphicID"));
    });
    if (index < 0 || (mask & (1<<index))) { socket.SysMessage("That item is not required or is already complete."); return; }
    small.Delete();
    mask |= 1<<index;
    large.SetTag("largeMask",mask);
    large.SetTag("amountCur",group.recipes.filter(function(id,i) { return !!(mask & (1<<i)); }).length);
    large.Refresh();
    OpenLarge(user,large);
}
function MatchesSmallItem(deed,item)
{
    if (!ValidateObject(item) || !item.isItem || item.madeWith <= 0) return false;
    var type = Number(deed.GetTag("bodType")), trade = Trade(type);
    if (!trade || item.madeWith-1 != trade.skill) return false;
    var made = CreateEntries[item.entryMadeFrom], graphic = Number(deed.GetTag("graphicID"));
    if (item.id != graphic && (!made || made.id != graphic)) return false;
    return Number(item.GetTag("AosCraftMaterial") || 0) == Number(deed.GetTag("materialColor") || 0);
}
function DispenseAosReward(user,deed,goldMultiplier,fameMultiplier)
{
    var type = Number(deed.GetTag("bodType")), trade = Trade(type), data = LoadBulkOrders();
    if (!trade || !data) return false;
    var large = deed.sectionID.split("_")[0] == "largebod", group = large ? GetGroup(deed) : null;
    if (large && !LargeComplete(deed)) return false;
    var quantity = data.quantities.indexOf(Number(deed.GetTag("amountMax")));
    var material = trade.materialHues.indexOf(Number(deed.GetTag("materialColor") || 0));
    if (quantity < 0 || material < 0) return false;
    var exceptional = !!deed.GetTag("reqExceptional"), points = data.quantityPoints[quantity]+trade.materialPoints[material]+(exceptional ? trade.exceptionalPoints : 0)+(group ? group.points : 0);
    var row = (group ? group.goldIndex : 0)+(exceptional ? 1 : 0);
    if (!trade.gold[row] || !trade.gold[row][quantity]) return false;
    var baseGold = trade.gold[row][quantity][material];
    var tier = trade.rewards.filter(function(entry) { return entry.points <= points; }).sort(function(a,b) { return b.points-a.points; })[0];
    if (!tier || !Number.isFinite(baseGold)) return false;
    var chosen = WeightedChoice(tier.items,function(entry) { return entry.weight; });
    if (!chosen) return false;
    var socket = user.socket, pack = user.pack;
    var special = CreateDFNItem(socket,user,chosen.section,chosen.amount || 1,"ITEM",false);
    if (!ValidateObject(special)) return false;
    if (chosen.hues && chosen.hues.length) special.colour = chosen.hues[RandomNumber(0,chosen.hues.length-1)];
    var goldAmount = Math.max(0,Math.floor(baseGold*(0.9+Math.random()*0.211)*goldMultiplier));
    var payment = null, check = goldAmount >= 5000;
    if (goldAmount > 0)
    {
        payment = CreateDFNItem(socket,user,check ? "bankcheck" : "0x0eed",check ? 1 : goldAmount,"ITEM",false);
        if (!ValidateObject(payment)) { special.Delete(); return false; }
        if (check) payment.SetTag("CheckSize",goldAmount);
    }
    if (!ValidateObject(pack) || pack.totalItemCount+(payment ? 2 : 1) > pack.maxItems ||
        pack.weight+special.weight+(payment ? payment.weight : 0) > pack.maxWeight)
    {
        special.Delete(); if (ValidateObject(payment)) payment.Delete();
        socket.SysMessage("Your backpack cannot hold the reward.");
        return false;
    }
    special.container = pack; special.PlaceInPack();
    if (payment) { payment.container = pack; payment.PlaceInPack(); }
    user.fame = Math.min(10000,user.fame+Math.max(0,Math.floor(Math.pow(Math.floor(points/50),2)*fameMultiplier)));
    socket.SysMessage("Thank you! Here is the reward for your bulk order.");
    return true;
}
function onTooltip(deed)
{
    var group = GetGroup(deed);
    if (!group) return "Unissued large bulk order";
    return group.name+" - "+deed.GetTag("amountCur")+"/"+group.recipes.length+" orders completed\n"+
        deed.GetTag("amountMax")+" per item; "+(deed.GetTag("reqExceptional") ? "Exceptional" : "Any quality")+"; "+MaterialName(Number(deed.GetTag("bodType")),Number(deed.GetTag("materialColor")));
}
