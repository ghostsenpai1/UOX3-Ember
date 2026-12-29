// AoS crafting options, material enhancement and repair deeds.
// Configurable material profiles and supported trades live in jsdata/crafting/aos_crafting.json.
var aosCraftConfig = null;
var aosCraftLoadAttempted = false;
var skillByCraft = {}, craftByIndex = {}, metals = {}, leathers = {}, leatherHues = [0], leatherIDs = [];

// Internal engine property names, not shard balance settings.
const resistProps = ["def","resistHeat","resistCold","resistPoison","resistLightning"];
const damageTags = ["AosDamagePhysical","AosDamageFire","AosDamageCold","AosDamagePoison","AosDamageEnergy"];
const elements = ["physical","fire","cold","poison","energy"];

function ValidCraftBonuses(bonuses, fields, valuesKey)
{
    if (!bonuses || !bonuses[valuesKey]) return false;
    for (var i = 0; i < fields.length; i++)
    {
        var value = bonuses[valuesKey][fields[i]];
        if (!Number.isInteger(value) || value < 0 || value > 100) return false;
    }
    return Number.isInteger(bonuses.durabilityBonus) && bonuses.durabilityBonus >= 0 && bonuses.durabilityBonus <= 100 &&
        Number.isInteger(bonuses.luck) && bonuses.luck >= 0 &&
        Number.isInteger(bonuses.lowerRequirements) && bonuses.lowerRequirements >= 0 && bonuses.lowerRequirements <= 100;
}
function ValidMaterial(profile, weapon)
{
    if (!profile || !Number.isInteger(profile.hue) || profile.hue <= 0 || profile.hue > 65535 ||
        typeof profile.name != "string" || !profile.name.length ||
        !Number.isInteger(profile.minSkill) || profile.minSkill < 0 || profile.minSkill > 1200 ||
        !ValidCraftBonuses(profile.armor,elements,"resistances")) return false;
    if (!weapon) return true;
    var types = elements.slice(1);
    if (!ValidCraftBonuses(profile.weapon,types,"damageConversion")) return false;
    return types.reduce(function(sum,type) { return sum + profile.weapon.damageConversion[type]; },0) <= 100;
}
function LoadAosCraftConfig()
{
    if (aosCraftLoadAttempted) return !!aosCraftConfig;
    aosCraftLoadAttempted = true;
    var file = new UOXCFile();
    var contents = "", opened = false;
    try
    {
        file.Open("aos_crafting.json","r","crafting",true);
        if (file.Length() < 0) throw new Error("Unable to open file");
        opened = true;
        while (!file.EOF())
        {
            var line = file.ReadUntil("\n");
            if (line != null) contents += line;
        }
        contents = contents.replace(/^\uFEFF/,"").replace(/\u00FF/g,"").replace(/\u00A0/g," ").trim();
        var config = JSON.parse(contents);
        if (!Array.isArray(config.crafts) || !Array.isArray(config.metals) || !Array.isArray(config.leathers) ||
            !Array.isArray(config.leatherItemIDs) || !config.leatherItemIDs.length) throw new Error("Missing configuration tables");
        var skills = {}, names = {}, metalMap = {}, leatherMap = {}, hues = [0];
        config.crafts.forEach(function(craft)
        {
            if (!Number.isInteger(craft.index) || craft.index <= 0 || craft.index > 255 || skills[craft.index] !== undefined ||
                !Number.isInteger(craft.skill) || craft.skill < 0 || craft.skill > 63 || typeof craft.name != "string" || !craft.name.length)
                throw new Error("Invalid or duplicate craft");
            skills[craft.index] = craft.skill; names[craft.index] = craft.name;
        });
        config.metals.forEach(function(profile)
        {
            if (!ValidMaterial(profile,true) || metalMap[profile.hue]) throw new Error("Invalid or duplicate metal profile");
            metalMap[profile.hue] = profile;
        });
        config.leathers.forEach(function(profile)
        {
            if (!ValidMaterial(profile,false) || leatherMap[profile.hue]) throw new Error("Invalid or duplicate leather profile");
            leatherMap[profile.hue] = profile; hues.push(profile.hue);
        });
        if (config.leatherItemIDs.some(function(id) { return !Number.isInteger(id) || id <= 0 || id > 65535; }))
            throw new Error("Invalid leather item ID");
        skillByCraft = skills; craftByIndex = names; metals = metalMap; leathers = leatherMap;
        leatherHues = hues; leatherIDs = config.leatherItemIDs;
        aosCraftConfig = config;
        return true;
    }
    catch (error)
    {
        Console.Error("AoS crafting: jsdata/crafting/aos_crafting.json: " + error);
        return false;
    }
    finally
    {
        if (opened) file.Close();
        file.Free();
    }
}
function ReloadAosCraftConfig()
{
    aosCraftConfig = null;
    aosCraftLoadAttempted = false;
    return LoadAosCraftConfig();
}

function IsAosCraftEra() { return EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum("aos"); }
function InBackpack(user, item)
{
    if (!ValidateObject(user) || !ValidateObject(item) || !item.isItem || !ValidateObject(user.pack)) return false;
    var parent = item.container;
    for (var i = 0; i < 64 && ValidateObject(parent) && parent.isItem; i++)
    {
        if (parent.serial == user.pack.serial) return true;
        parent = parent.container;
    }
    return false;
}
function IsLeatherRecipe(recipe)
{
    return !!(LoadAosCraftConfig() && recipe && recipe.resources && recipe.resources.length && recipe.resources[0][2].some(function(id) { return leatherIDs.indexOf(id) >= 0; }));
}
function GetLeatherHue(user) { if (!LoadAosCraftConfig()) return 0; return leatherHues[Number(user.GetTempTag("AosLeatherIndex")) || 0] || 0; }
function LeatherLabel(user)
{
    if (!LoadAosCraftConfig()) return "Material configuration unavailable";
    var hue = GetLeatherHue(user), count = 0;
    for (var i = 0; i < leatherIDs.length; i++) count += user.ResourceCount(leatherIDs[i],hue);
    return (hue ? leathers[hue].name : "Regular") + " leather (" + count + ")";
}
function CheckMaterialSkill(user, skill, hue)
{
    if (!LoadAosCraftConfig()) return false;
    var profile = skill == 7 ? metals[hue] : skill == 34 ? leathers[hue] : null;
    return !hue || (skill != 7 && skill != 34) || !!(profile && user.baseskills[skill] >= profile.minSkill);
}
function CraftMaterialName(skill,hue)
{
    if (!LoadAosCraftConfig()) return "";
    var profile = skill == 7 ? metals[hue] : leathers[hue];
    return profile ? profile.name : "";
}
function ApplyMaterial(item, profile, hue, weapon)
{
    if (item.GetTag("AosCraftMaterial")) return false;
    var attr = weapon ? profile.weapon : profile.armor;
    if (!attr) return false;
    if (weapon)
    {
        var damage = [], total = 0;
        for (var j = 0; j < 5; j++) { damage[j] = Number(item.GetTag(damageTags[j])) || 0; total += damage[j]; }
        damage[0] += Math.max(0,100-total);
        for (var j = 1; j < 5; j++)
        {
            var converted = Math.min(damage[0],profile.weapon.damageConversion[elements[j]]);
            damage[j] += converted;
            damage[0] -= converted;
        }
        for (var j = 0; j < 5; j++) item.SetTag(damageTags[j],damage[j]);
        item.SetTag("AosDamageDefined",1);
    }
    else for (var j = 0; j < 5; j++) item[resistProps[j]] += profile.armor.resistances[elements[j]];
    item.aosDurabilityBonus = Math.min(100,item.aosDurabilityBonus + attr.durabilityBonus);
    item.luck += attr.luck;
    item.aosLowerRequirements = Math.min(100,item.aosLowerRequirements + attr.lowerRequirements);
    item.SetTag("AosCraftMaterial",hue);
    item.colour = hue;
    item.Refresh();
    return true;
}
function ApplyCraftMaterial(item, makeID)
{
    if (!IsAosCraftEra() || !LoadAosCraftConfig() || item.maxhp <= 0 || item.GetTag("AosCraftMaterial")) return;
    var entry = CreateEntries[makeID];
    if (!entry || !entry.skills.length) return;
    var skill = entry.skills[0][0], hue = item.colour, weapon = item.hidamage > 0 && item.layer > 0 && item.layer <= 2;
    if (skill == 7 && IsMetalRecipe(entry) && metals[hue] && (weapon || item.layer > 1)) ApplyMaterial(item,metals[hue],hue,weapon);
    else if (skill == 34 && IsLeatherRecipe(entry) && leathers[hue] && item.layer > 1 && item.hidamage <= 0)
        ApplyMaterial(item,leathers[hue],hue,false);
}
function FindRecipe(item, craft)
{
    var skill = skillByCraft[craft], entry;
    if (item.entryMadeFrom)
    {
        entry = CreateEntries[item.entryMadeFrom];
        if (entry && entry.skills.length && entry.skills[0][0] == skill) return entry;
    }
    var entries = TriggerEvent(4038,"CraftMapRegistry",craftByIndex[craft]) || [];
    for (var i = 0; i < entries.length; i++)
    {
        var ids = entries[i].oreMake || [entries[i].makeID];
        for (var j = 0; j < ids.length; j++)
        {
            if (!ids[j]) continue;
            entry = CreateEntries[ids[j]];
            if (entry && entry.id == item.id && entry.skills.length && entry.skills[0][0] == skill) return entry;
        }
    }
    return null;
}
function NearbyAnvil(user,item,socket)
{
    return ValidateObject(item) && [0x0faf,0x0fb0,0x2dd5,0x2dd6].indexOf(item.id) >= 0;
}
function ToolAllowed(user,tool,craft)
{
    if (!InBackpack(user,tool) || tool.movable == 3 || (GetServerSetting("ToolUseLimit") && tool.usesLeft <= 0)) return false;
    var info = TriggerEvent(4031,"GetCraftToolEntry",user,tool);
    return info && info.craftIndex == craft;
}
function AtCraftStation(user,craft,socket)
{
    return craft != 5 || AreaItemFunction("NearbyAnvil",user,3,socket) > 0;
}
function BeginAction(socket,button,craft)
{
    if (!IsAosCraftEra()) return false;
    var user = socket.currentChar;
    if (button == 60)
    {
        var mode = ((Number(user.GetTag("AosMakerMarkMode")) || 0) + 1) % 3;
        user.SetTag("AosMakerMarkMode",mode);
        return true;
    }
    if (!LoadAosCraftConfig())
    {
        if (button == 61 || button == 62 || button == 64) { socket.SysMessage("AoS crafting configuration unavailable."); return true; }
        return false;
    }
    if (button == 64 && craft == 4)
    {
        user.SetTempTag("AosLeatherIndex",((Number(user.GetTempTag("AosLeatherIndex")) || 0)+1)%leatherHues.length);
        return true;
    }
    if (!skillByCraft[craft] || (button != 61 && button != 62)) return false;
    if (button == 62 && craft != 4 && craft != 5) return false;
    var tool = socket.tempObj;
    if (!ToolAllowed(user,tool,craft)) { socket.SysMessage("You need the appropriate crafting tool in your backpack."); return true; }
    if (!AtCraftStation(user,craft,socket)) { socket.SysMessage("You must be near an anvil."); return true; }
    user.SetTempTag("AosCraftAction",button);
    user.SetTempTag("AosCraftActionSkill",craft);
    user.SetTempTag("AosCraftActionTool",tool.serial);
    user.SetTempTag("AosCraftActionHue",craft == 4 ? GetLeatherHue(user) : Number(user.GetTempTag("resourceHue")) || 0);
    socket.CustomTarget(0,button == 61 ? "Select equipment to repair, or a blank scroll to create a repair deed." : "Select equipment to enhance with the selected material.");
    return true;
}
function onCallback0(socket,item)
{
    var user = socket.currentChar;
    var action = Number(user.GetTempTag("AosCraftAction")), craft = Number(user.GetTempTag("AosCraftActionSkill"));
    var tool = CalcItemFromSer(Number(user.GetTempTag("AosCraftActionTool"))), hue = Number(user.GetTempTag("AosCraftActionHue"));
    user.SetTempTag("AosCraftAction",null);
    if (!IsAosCraftEra() || !LoadAosCraftConfig() || user.dead || !skillByCraft[craft] || !ToolAllowed(user,tool,craft) || !AtCraftStation(user,craft,socket)) return;
    if (!InBackpack(user,item) || item.movable == 3) { socket.SysMessage("That item must be in your backpack."); return; }
    if (action == 61)
    {
        if (item.id == 0x0e34) CreateRepairDeed(socket,user,item,craft);
        else RepairEquipment(socket,user,item,craft,user.skills[skillByCraft[craft]],null);
    }
    else if (action == 62) EnhanceEquipment(socket,user,item,craft,hue);
}
function CreateRepairDeed(socket,user,scroll,craft)
{
    var skill = user.baseskills[skillByCraft[craft]];
    if (skill < 500) { socket.SysMessage("You must have at least 50.0 skill to create a repair deed."); return; }
    var deed = CreateDFNItem(socket,user,"aos_repair_deed",1,"ITEM",true);
    if (!ValidateObject(deed)) return;
    deed.SetTag("RepairCraft",craft);
    deed.SetTag("RepairSkill",skill);
    deed.name = craftByIndex[craft] + " repair service contract";
    if (scroll.amount > 1) scroll.amount--; else scroll.Delete();
    deed.Refresh();
    socket.SysMessage("You create a repair service contract.");
}
function RepairVendorNearby(user,vendor,socket)
{
    if (!ValidateObject(vendor) || !vendor.npc || vendor.dead) return false;
    var craft = Number(user.GetTempTag("AosRepairVendorSkill"));
    if (craft == 5 && vendor.GetTag("bodType") == 1 || craft == 4 && vendor.GetTag("bodType") == 2) return true;
    // Use profession skills for the other trades, requiring an actual shopkeeper.
    return vendor.isShop && vendor.skills[skillByCraft[craft]] >= 500;
}
function AtRepairVendor(user,craft,socket)
{
    user.SetTempTag("AosRepairVendorSkill",craft);
    var result = AreaCharacterFunction("RepairVendorNearby",user,3,socket) > 0;
    user.SetTempTag("AosRepairVendorSkill",null);
    return result;
}
function onUseChecked(user,deed)
{
    if (!IsAosCraftEra() || !LoadAosCraftConfig() || !InBackpack(user,deed) || user.dead) return false;
    var craft = Number(deed.GetTag("RepairCraft"));
    if (!skillByCraft[craft] || !AtRepairVendor(user,craft,user.socket))
    { user.socket.SysMessage("You must be near a shopkeeper of the appropriate trade."); return false; }
    user.SetTempTag("AosRepairDeedSerial",deed.serial);
    user.socket.CustomTarget(1,"Select the item you wish to repair.");
    return false;
}
function onCallback1(socket,item)
{
    var user = socket.currentChar, deed = CalcItemFromSer(Number(user.GetTempTag("AosRepairDeedSerial")));
    user.SetTempTag("AosRepairDeedSerial",null);
    if (!IsAosCraftEra() || !LoadAosCraftConfig() || user.dead || !InBackpack(user,deed) || deed.sectionID != "aos_repair_deed" || !InBackpack(user,item)) return;
    var craft = Number(deed.GetTag("RepairCraft")), skill = Number(deed.GetTag("RepairSkill"));
    if (!skillByCraft[craft] || skill < 500 || skill > 1200 || !AtRepairVendor(user,craft,socket)) return;
    RepairEquipment(socket,user,item,craft,skill,deed);
}
function RepairEquipment(socket,user,item,craft,skill,deed)
{
    if (!InBackpack(user,item) || item.movable == 3 || item.maxhp <= 0 || item.layer == 0 || !FindRecipe(item,craft))
    { socket.SysMessage("That item cannot be repaired with this trade."); return; }
    var max = item.maxhp, hp = Math.max(0,item.health);
    if (hp >= max) { socket.SysMessage("That item is already fully repaired."); return; }
    if (max <= 1) { socket.SysMessage("That item is too worn out to repair."); return; }
    if (GetServerSetting("ItemRepairDurabilityLoss") && RandomNumber(0,99) < 40 + max - hp - Math.floor(skill/100))
    {
        item.maxhp = max-1;
        item.health = Math.max(0,hp-1);
        max = item.maxhp;
        hp = item.health;
    }
    var diff = Math.floor((max-hp)*1250/Math.max(1,max))-250;
    var low = diff-250, high = diff+250;
    var success = RandomNumber(0,9999) < Math.max(0,Math.min(1,(skill-low)/(high-low)))*10000;
    if (!deed) success = user.CheckSkill(skillByCraft[craft],low,high,false,success ? 1 : -1);
    else deed.Delete();
    if (success) item.health = item.maxhp;
    item.Refresh();
    socket.SysMessage(success ? "You repair the item successfully." : "You fail to repair the item.");
}
function IsMetalRecipe(recipe)
{
    return !!(recipe && recipe.resources.length && recipe.resources[0][2].some(function(id) { return id == 0x1bf2 || id == 0x1bef || id == 0x1bf0 || id == 0x1bf1; }));
}
function EnhanceEquipment(socket,user,item,craft,hue)
{
    var profile = craft == 5 ? metals[hue] : leathers[hue];
    var recipe = FindRecipe(item,craft), weapon = item.hidamage > 0 && item.layer > 0 && item.layer <= 2;
    if (!profile || !recipe || item.maxhp <= 0 || item.layer == 0 || (weapon && craft != 5) ||
        (craft == 4 && !IsLeatherRecipe(recipe)) || (craft == 5 && !IsMetalRecipe(recipe)) || item.GetTag("AosCraftMaterial") ||
        (craft == 5 && metals[item.colour]) || (craft == 4 && leathers[item.colour]))
    { socket.SysMessage("That item cannot be enhanced with the selected material."); return; }
    if (!CheckMaterialSkill(user,skillByCraft[craft],hue) || user.skills[skillByCraft[craft]] <= recipe.skills[0][1])
    { socket.SysMessage("You lack the skill to enhance this item."); return; }
    for (var r = 0; r < recipe.resources.length; r++)
    {
        var resource = recipe.resources[r], ids = resource[2], count = 0, resourceHue = r == 0 ? hue : resource[1];
        for (var i = 0; i < ids.length; i++) count += user.ResourceCount(ids[i],resourceHue);
        if (count < resource[0]) { socket.SysMessage("You do not have enough of the required materials."); return; }
    }
    var base = 20 - Math.max(0,Math.floor((user.skills[skillByCraft[craft]]/10-90)/10));
    var risks = [], attr = weapon ? profile.weapon : profile.armor;
    if (weapon)
    {
        for (var i = 0; i < 4; i++) if (profile.weapon.damageConversion[elements[i+1]]) risks.push(base);
        if (item.damageIncrease > 0) risks.push(base + Math.floor(item.damageIncrease/4));
    }
    else for (var i = 0; i < 5; i++) if (profile.armor.resistances[elements[i]]) risks.push(base + item[resistProps[i]]);
    if (attr.durabilityBonus) risks.push(base + Math.floor(item.maxhp/40));
    if (attr.luck) risks.push(base + 10 + Math.floor(item.luck/2));
    if (attr.lowerRequirements) risks.push(base + Math.floor(item.aosLowerRequirements/4));
    var result = 0;
    for (var i = 0; i < risks.length && !result; i++)
    {
        var roll = RandomNumber(0,99);
        if (roll < 10) result = 1; else if (roll < risks[i]) result = 2;
    }
    for (var r = 0; r < recipe.resources.length; r++)
    {
        var resource = recipe.resources[r], ids = resource[2], resourceHue = r == 0 ? hue : resource[1];
        var consume = result ? Math.ceil(resource[0]/2) : resource[0];
        for (var i = 0; i < ids.length && consume > 0; i++) consume -= user.UseResource(consume,ids[i],resourceHue);
    }
    if (result == 2) { item.Delete(); socket.SysMessage("The enhancement fails catastrophically and the item is destroyed."); }
    else if (result == 1) socket.SysMessage("The enhancement fails; some material was lost.");
    else { ApplyMaterial(item,profile,hue,weapon); socket.SysMessage("You successfully enhance the item."); }
}
function onTooltip(deed)
{
    if (!LoadAosCraftConfig()) return "Repair configuration unavailable";
    var craft = Number(deed.GetTag("RepairCraft"));
    return (craftByIndex[craft] || "Unknown") + " repair skill: " + (Number(deed.GetTag("RepairSkill"))/10).toFixed(1);
}
function MakerLabel(user)
{
    return ["Mark item","Do not mark","Ask each time"][Number(user.GetTag("AosMakerMarkMode")) || 0] || "Mark item";
}
function QueueMakerPrompt(user,item)
{
    if (Number(user.GetTag("AosMakerMarkMode")) != 2 || item.rank != 10 || item.madeWith <= 0 || user.baseskills[item.madeWith-1] < 1000 || !InBackpack(user,item)) return;
    var queue = String(user.GetTempTag("AosMakerQueue") || "").split(",").filter(Boolean);
    queue.push(String(item.serial));
    user.SetTempTag("AosMakerQueue",queue.join(","));
    if (queue.length == 1) ShowMakerPrompt(user);
}
function ShowMakerPrompt(user)
{
    if (!user.socket) return;
    var queue = String(user.GetTempTag("AosMakerQueue") || "").split(",").filter(Boolean);
    while (queue.length && !InBackpack(user,CalcItemFromSer(Number(queue[0])))) queue.shift();
    user.SetTempTag("AosMakerQueue",queue.join(","));
    if (!queue.length) return;
    var item = CalcItemFromSer(Number(queue[0])), g = new Gump;
    g.AddPage(0); g.AddBackground(0,0,360,145,5054);
    g.AddText(20,20,0x480,"Place your maker's mark on this item?");
    g.AddText(20,45,0x480,item.name);
    g.AddButton(20,90,4005,4007,1,0,1); g.AddText(55,90,0x480,"Mark");
    g.AddButton(185,90,4005,4007,1,0,2); g.AddText(220,90,0x480,"Do not mark");
    g.Send(user.socket); g.Free();
}
function onGumpPress(socket,button,data)
{
    var user = socket.currentChar;
    var queue = String(user.GetTempTag("AosMakerQueue") || "").split(",").filter(Boolean);
    if (!queue.length) return;
    var item = CalcItemFromSer(Number(queue.shift()));
    user.SetTempTag("AosMakerQueue",queue.join(","));
    if (button == 1 && IsAosCraftEra() && InBackpack(user,item)) { SetCraftMakersMark(user,item,true); item.Refresh(); }
    ShowMakerPrompt(user);
    TriggerEvent( 7512, "ShowNextFactionCraftPrompt", user );
}

function HasPendingMakerPrompt( pUser )
{
	return !!pUser.GetTempTag( "AosMakerQueue" );
}
