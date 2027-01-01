/// <reference path="../../definitions.d.ts" />
// @ts-check
// This command opens the script-driven Go Locations menu.

function CommandRegistration()
{
	RegisterCommand( "travel", 8, true );
}

/** @type { ( socket: Socket, cmdString: string ) => void } */
function command_TRAVEL( socket, cmdString )
{
	var pUser = socket.currentChar;
	pUser.ExecuteCommand( "go" );
}
