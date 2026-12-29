const escortConfig = {
    scriptId: 8034,
    interactionRange: 3,
    arrivalRange: 4,
    separationRange: 18,
    separationGraceMs: 60000,
    checkIntervalMs: 1000,
    fameRewardPer100: 50,
    goldRewardFraction: 0.25,
    maxReward: 65535
};

function deadline(setting)
{
    const seconds = Number(GetServerSetting(setting));
    return seconds > 0 ? String(Date.now() + seconds * 1000) : "0";
}

function expired(npc)
{
    const time = Number(npc.GetTag("TownEscortDeadline"));
    return time > 0 && Date.now() >= time;
}

function sameMap(a, b)
{
    return a.worldnumber === b.worldnumber && a.instanceID === b.instanceID;
}

function distance(a, b)
{
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function speak(npc, player, id, ...values)
{
    let line = GetDictionaryEntry(id, player.socket.language);
    for (const value of values)
        line = line.replace(/%[sd]/, () => String(value));
    npc.TextMessage(line, true);
}

function clearPlayer(npc, player)
{
    if (ValidateObject(player) && Number(player.GetTag("TownEscortSerial")) === npc.serial)
        player.SetTag("TownEscortSerial", null);
}

function retire(npc, player)
{
    npc.SetTag("TownEscortState", "done");
    RemoveEscortNotice(npc);
    clearPlayer(npc, player);
    npc.questType = 0;
    npc.questDestRegion = 0;
    npc.Follow(null);
    npc.owner = null;
    npc.wandertype = 2;
    npc.SetTag("TownEscortDeadline", String(Date.now() + Math.max(1, Number(GetServerSetting("EscortDoneExpire"))) * 1000));
}

function createEscort(npc)
{
    if (!GetServerSetting("EscortEnabled") || !npc.region || npc.GetTag("TownEscortState")) return false;
    const destinations = GetEscortDestinations(npc);
    if (!destinations.length) return false;
    npc.questOrigRegion = npc.region.id;
    npc.questDestRegion = destinations[RandomNumber(0, destinations.length - 1)];
    npc.questType = 255;
    npc.aitype = 0;
    npc.wandertype = 0;
    npc.isAwake = true;
    npc.SetTag("TownEscortState", "waiting");
    npc.SetTag("TownEscortDeadline", deadline("EscortInitExpire"));
    if (!npc.HasScriptTrigger(escortConfig.scriptId)) npc.AddScriptTrigger(escortConfig.scriptId);
    if (!PostEscortNotice(npc)) return false;
    npc.StartTimer(escortConfig.checkIntervalMs, 1, escortConfig.scriptId);
    return true;
}

function onEscortAction(player, npc, action)
{
    if (!ValidateObject(npc) || !npc.npc || npc.dead) return false;
    if (action === "create") return createEscort(npc);
    if (!ValidateObject(player) || player.npc || !player.socket || npc.questType !== 255) return false;
    const state = npc.GetTag("TownEscortState");
    if (action === "betray" || action === "abandon")
    {
        if (state !== "active" || !ValidateObject(npc.owner) || npc.owner.serial !== player.serial) return false;
        if (action === "abandon" && (!sameMap(player, npc) || distance(player, npc) > escortConfig.interactionRange)) return false;
        speak(npc, player, 1797);
        retire(npc, player);
        return true;
    }
    if (!GetServerSetting("EscortEnabled") || player.dead || !sameMap(player, npc) ||
        distance(player, npc) > escortConfig.interactionRange || !player.CanSee(npc)) return false;
    const destination = GetTownRegion(npc.questDestRegion);
    if (!destination || expired(npc)) return false;
    if (action === "destination" || (action === "accept" && state === "active"))
    {
        if (!ValidateObject(npc.owner)) speak(npc, player, 1296, destination.name);
        else if (npc.owner.serial === player.serial) speak(npc, player, 1295, destination.name);
        else speak(npc, player, 1297, destination.name, npc.owner.name);
        return true;
    }
    if (action !== "accept" || state !== "waiting" || ValidateObject(npc.owner)) return false;
    const serial = Number(player.GetTag("TownEscortSerial"));
    if (serial > 0)
    {
        const other = CalcCharFromSer(serial);
        if (ValidateObject(other) && other.questType === 255 && ValidateObject(other.owner) &&
            other.owner.serial === player.serial)
        {
            player.socket.SysMessage("You are already escorting someone.");
            return false;
        }
    }
    npc.SetTag("TownEscortState", "active");
    npc.SetTag("TownEscortDeadline", deadline("EscortActiveExpire"));
    npc.owner = player;
    npc.Follow(player);
    player.SetTag("TownEscortSerial", String(npc.serial));
    RemoveEscortNotice(npc);
    speak(npc, player, 1294, destination.name);
    return true;
}

function completeEscort(npc, player)
{
    const destination = GetTownRegion(npc.questDestRegion);
    const origin = GetTownRegion(npc.questOrigRegion);
    if (!destination) return;
    const reward = Math.min(escortConfig.maxReward, Math.max(0,
        Math.floor(Math.max(0, npc.fame) / 100) * escortConfig.fameRewardPer100 +
        Math.round(npc.ResourceCount(0x0eed, 0) * escortConfig.goldRewardFraction)));
    // Clear quest state before rewards or virtue events: no duplicate rewards.
    retire(npc, player);
    const payment = reward > 0 ? CreateDFNItem(player.socket, player, "0x0EED", reward, "ITEM", true) : null;
    speak(npc, player, ValidateObject(payment) ? 739 : 738, player.name, destination.name);
    if (ValidateObject(payment))
        player.socket.SysMessage("You have received " + reward + " gold coins.");
    TriggerEvent(0, "onEscortComplete", player, npc, !!origin && /new haven/i.test(origin.name));
}

function onTimer(npc, timerId)
{
    if (timerId !== 1 || !ValidateObject(npc)) return;
    const state = npc.GetTag("TownEscortState");
    if (!state) return;
    const player = npc.owner;
    if (expired(npc) || npc.dead || !GetServerSetting("EscortEnabled"))
    {
        RemoveEscortNotice(npc);
        clearPlayer(npc, player);
        npc.Delete();
        return;
    }
    if (state === "active")
    {
        const nearby = ValidateObject(player) && player.online && !!player.socket && !player.dead &&
            sameMap(npc, player) && distance(npc, player) <= escortConfig.separationRange;
        if (nearby)
        {
            npc.SetTag("TownEscortLostSince", null);
            if (npc.region && player.region && npc.region.id === npc.questDestRegion &&
                player.region.id === npc.questDestRegion && distance(npc, player) <= escortConfig.arrivalRange)
                completeEscort(npc, player);
        }
        else
        {
            const lost = Number(npc.GetTag("TownEscortLostSince"));
            if (!lost) npc.SetTag("TownEscortLostSince", String(Date.now()));
            else if (Date.now() - lost >= escortConfig.separationGraceMs) retire(npc, player);
        }
    }
    npc.StartTimer(escortConfig.checkIntervalMs, 1, escortConfig.scriptId);
}

// Re-arm timers after loading saved escort NPCs.
function onStart(npc)
{
    if (!ValidateObject(npc) || !npc.npc || !npc.GetTag("TownEscortState")) return;
    npc.isAwake = true;
    if (npc.GetTag("TownEscortState") === "waiting" && !PostEscortNotice(npc)) { npc.Delete(); return; }
    if (npc.GetTag("TownEscortState") === "active" && ValidateObject(npc.owner)) npc.Follow(npc.owner);
    npc.KillTimers(escortConfig.scriptId);
    npc.StartTimer(escortConfig.checkIntervalMs, 1, escortConfig.scriptId);
}

function onDeath(npc, corpse)
{
    if (!npc.GetTag("TownEscortState")) return;
    RemoveEscortNotice(npc);
    clearPlayer(npc, npc.owner);
    npc.SetTag("TownEscortState", "done");
    npc.questType = 0;
    npc.SetTag("TownEscortDeadline", String(Date.now() + 1000));
}

function onDelete(npc, objType)
{
    if (npc.GetTag("TownEscortState"))
    {
        RemoveEscortNotice(npc);
        clearPlayer(npc, npc.owner);
    }
}
