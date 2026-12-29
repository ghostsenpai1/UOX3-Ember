// Native code validates packet structure, board identity, map, instance and range.
// These gameplay permissions can be adjusted without rebuilding Ember.
const messageBoardConfig = {
    localPostingLevel: 0,
    staffPostingLevel: "GM",
    removalLevel: "GM",
    allowDeadPosting: false
};

function onMessageBoardAccess(player, board, action, scope)
{
    if (action === "open" || action === "read") return true;
    if (action === "post")
    {
        if (player.dead && !messageBoardConfig.allowDeadPosting) return false;
        if (scope !== 3 && player.commandlevel < GetCommandLevelVal(messageBoardConfig.staffPostingLevel))
        {
            player.socket.SysMessage(GetDictionaryEntry(9036, player.socket.language));
            return false;
        }
        return player.commandlevel >= Math.max(messageBoardConfig.localPostingLevel, Number(GetServerSetting("PostingLevel")));
    }
    if (action === "remove")
    {
        if (player.commandlevel >= Math.max(GetCommandLevelVal(messageBoardConfig.removalLevel), Number(GetServerSetting("RemovalLevel")))) return true;
        player.socket.SysMessage(GetDictionaryEntry(9037, player.socket.language));
    }
    return false;
}
