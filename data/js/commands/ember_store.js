const pendingStoreCreditTargets = new Map();

function CommandRegistration()
{
	RegisterCommand( "store", 0, true );
	RegisterCommand( "storecredits", 8, true );
}

function command_STORE( socket, cmdString )
{
	if( socket && ValidateObject( socket.currentChar )) TriggerEvent( 7711, "OpenStore", socket.currentChar );
}

function command_STORECREDITS( socket, cmdString )
{
	if( !socket || !ValidateObject( socket.currentChar ) || socket.currentChar.commandlevel < 8 ) return;
	const input = String( cmdString || "" ).trim();
	const amount = Number( input );
	if( !/^[+-]?\d+$/.test( input ) || !Number.isInteger( amount ) || Math.abs( amount ) > 2147483647 )
	{
		socket.SysMessage( "Usage: 'storecredits <signed amount> (0 to inspect a balance), then target a player." );
		return;
	}
	pendingStoreCreditTargets.set( socket.currentChar.serial, { amount, expires: Date.now() + 60000 });
	socket.CustomTarget( 0, "Select the player account to manage." );
}

function onCallback0( socket, target )
{
	const gm = socket.currentChar;
	if( !ValidateObject( gm )) return;
	const request = pendingStoreCreditTargets.get( gm.serial );
	pendingStoreCreditTargets.delete( gm.serial );
	if( !request || request.expires <= Date.now() || gm.commandlevel < 8 || socket.GetWord( 11 ) === 0xffff || !ValidateObject( target ) || !target.isChar || target.npc || !target.account || target.account.id === 0xffff ) return;
	const balance = target.account.storeCredits;
	const updated = balance + request.amount;
	if( !Number.isInteger( updated ) || updated < 0 || updated > 2147483647 ) { socket.SysMessage( "The resulting balance is outside the allowed range." ); return; }
	if( request.amount !== 0 )
	{
		target.account.storeCredits = updated;
		Console.Log( "Credit adjustment gm=" + gm.serial + " account=" + target.account.id + " change=" + request.amount + " balance=" + updated, "ember_store.log" );
	}
	socket.SysMessage( "Account #" + target.account.id + " has " + updated + " " + ( TriggerEvent( 7711, "StoreCreditName" ) || "store credits" ) + "." );
}
