function CommandRegistration()
{
	RegisterCommand( "factions", 0, true );
	RegisterCommand( "factionsetup", 8, true );
}

function command_FACTIONS( pSocket, cmdString )
{
	if( pSocket && ValidateObject( pSocket.currentChar ))
	{
		TriggerEvent( 7511, "DisplayFactionMenu", pSocket.currentChar );
	}
}

function command_FACTIONSETUP( pSocket, cmdString )
{
	if( pSocket && ValidateObject( pSocket.currentChar ))
	{
		TriggerEvent( 7511, "SetupFactionStone", pSocket.currentChar, cmdString );
	}
}
