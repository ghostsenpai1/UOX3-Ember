function CommandRegistration()
{
	RegisterCommand( "anniversary", 0, true );
	RegisterCommand( "reloadanniversaries", 8, true );
}

function command_ANNIVERSARY( socket, cmdString )
{
	if( socket && ValidateObject( socket.currentChar ))
		TriggerEvent( 7704, "AnniversaryCommand", socket.currentChar, cmdString );
}

function command_RELOADANNIVERSARIES( socket, cmdString )
{
	if( !socket || !ValidateObject( socket.currentChar ) || socket.currentChar.commandlevel < 8 ) return;
	var loaded = TriggerEvent( 7704, "LoadAnniversaryConfig" );
	socket.SysMessage( loaded ? "Anniversary campaign settings reloaded." : "Anniversary configuration failed. Distribution is disabled; check the server console." );
}
