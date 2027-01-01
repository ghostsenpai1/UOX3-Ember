/// <reference path="../definitions.d.ts" />
// @ts-check
// This command is a shortcut for 'set color #, and updates the color of the command user's char

function CommandRegistration()
{
	RegisterCommand( "skin", 8, true );
}

/** @type { ( socket: Socket, cmdString: string ) => void } */
function command_SKIN( socket, cmdString )
{
	if( cmdString )
	{
		var pUser = socket.currentChar;
		var value = parseInt( cmdString );
		var body = pUser.id;
		const maxBodyId = Number( GetServerSetting( "MAXBODYID" ));

		if((( value & 0x4000 ) == 0x4000 ) && ( body >= 0x0190 && body <= maxBodyId ))
		{
			value = 0xF000;
		}

		if( value != 0x8000 )
		{
			pUser.colour = value;
			pUser.orgSkin = value;
		}
	}
}
