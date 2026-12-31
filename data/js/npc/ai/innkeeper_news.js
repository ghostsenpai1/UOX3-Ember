// Keep regular innkeeper vendor behavior; only handle news-related speech.
function onSpeech(speech, player, npc)
{
    const words = speech.trim().toLowerCase();
    const name = npc.name.toLowerCase();
    if (words === "news" || words === name + " news")
        return TriggerEvent(8036, "SpeakTownNews", player, npc) ? 1 : 0;
    if (words === "headlines" || words === name + " headlines")
        return TriggerEvent(8036, "OpenTownNews", player, npc) ? 1 : 0;
    return 0;
}
