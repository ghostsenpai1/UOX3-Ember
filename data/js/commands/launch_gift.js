function CommandRegistration()
{
	RegisterCommand( "launchgift", 0, true );
	RegisterCommand( "launchpromo", 8, true );
}

function command_LAUNCHGIFT( socket, cmdString )
{
	if( socket && ValidateObject( socket.currentChar ))
		TriggerEvent( 7701, "OpenLaunchGift", socket.currentChar );
}

// Purchase/early participation eligibility is supplied by staff, never inferred
// from a player's account age. These optional rewards are separate from the wizard.
function command_LAUNCHPROMO( socket, cmdString )
{
	if( !socket || !ValidateObject( socket.currentChar ) || socket.currentChar.commandlevel < 8 ) return;
	var kind = String( cmdString || "" ).trim().toLowerCase();
	if( kind != "preorder" && kind != "settler" )
	{
		socket.SysMessage( "Usage: 'launchpromo preorder or 'launchpromo settler" );
		return;
	}
	socket.currentChar.SetTempTag( "EmberLaunchPromoKind", kind );
	socket.CustomTarget( 0, "Select the verified eligible player." );
}

function onCallback0( socket, target )
{
	if( !socket || !ValidateObject( socket.currentChar ) || socket.currentChar.commandlevel < 8 ) return;
	var kind = String( socket.currentChar.GetTempTag( "EmberLaunchPromoKind" ) || "" );
	socket.currentChar.SetTempTag( "EmberLaunchPromoKind", null );
	if( socket.GetWord( 11 ) == 0xFFFF || !ValidateObject( target ) || !target.isChar || target.npc ) return;
	TriggerEvent( 7701, "GrantLaunchPromo", socket, target, kind );
}
