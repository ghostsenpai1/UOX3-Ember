/// <reference path="../definitions.d.ts" />
// @ts-check
// This command is a shortcut for changing the body ID of user

function CommandRegistration()
{
	RegisterCommand( "poly", 8, true );
}

/** @type { ( socket: Socket, cmdString: string ) => void } */
function command_POLY( socket, cmdString )
{
	if( cmdString )
	{
		var pUser = socket.currentChar;
		var newBody = parseInt( cmdString );
		var skinVal = pUser.colour;
		const maxBodyId = Number( GetServerSetting( "MAXBODYID" ));
	
		if( Number.isInteger( newBody ) && newBody >= 0 && newBody <= maxBodyId && newBody != 0x20 )
		{
			pUser.id = newBody;
			pUser.orgID = newBody;
			if((( skinVal & 0x4000 ) == 0x4000 ) && ( newBody >= 0x0190 && newBody <= maxBodyId ))
			{
				if( skinVal != 0x8000 )
				{
					pUser.colour = 0xF000;
					pUser.orgSkin = 0xF000;
				}
			}
		}
	}
}
