/// <reference path="../definitions.d.ts" />
// @ts-check

// House shrines use a per-character persistent cooldown, not a cooldown on the
// decoration itself. Replacing or redeeding the shrine cannot bypass that limit.
function CanUseVetAnkh( pUser, ankh )
{
	return ValidateObject( pUser ) && ValidateObject( ankh ) && ankh.GetTag( "vetDecorationAnkh" ) &&
		ankh.GetTag( "VetDecorationPlaced" ) && ankh.isLockedDown && ValidateObject( ankh.multi ) &&
		ankh.InRange( pUser, 2 ) && pUser.CanSee( ankh ) &&
		EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "ml" );
}

function UseVetAnkh( pUser, ankh )
{
	if( !pUser.socket || !CanUseVetAnkh( pUser, ankh ))
		return false;
	var socket = pUser.socket;
	if( pUser.dead && Number( pUser.GetTag( "VetAnkhNextUse" ) || 0 ) > Math.floor( Date.now() / 1000 ))
	{
		socket.SysMessage( "You must wait before using an ankh of sacrifice again." );
		return false;
	}
	pUser.SetTempTag( "VetAnkh", ankh.serial );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 360, 150, 2600 );
	gump.AddText( 20, 15, 1152, "Ankh of sacrifice" );
	gump.AddButton( 20, 50, 4005, 4007, 1, 0, pUser.dead ? 1 : 2 );
	gump.AddText( 55, 50, 1152, pUser.dead ? "Return to life" : pUser.karmaLock ? "Unlock karma" : "Lock karma" );
	gump.AddButton( 20, 90, 4017, 4019, 1, 0, 0 );
	gump.AddText( 55, 90, 1152, "Cancel" );
	gump.Send( socket );
	gump.Free();
	return false;
}

function onGumpPress( socket, button )
{
	var pUser = socket.currentChar;
	if( !ValidateObject( pUser ))
		return;
	var ankh = CalcItemFromSer( Number( pUser.GetTempTag( "VetAnkh" )));
	pUser.SetTempTag( "VetAnkh", null );
	if( !CanUseVetAnkh( pUser, ankh ))
		return;
	if( button == 1 && pUser.dead && !pUser.murderer )
	{
		var now = Math.floor( Date.now() / 1000 );
		if( Number( pUser.GetTag( "VetAnkhNextUse" ) || 0 ) > now )
			return;
		pUser.Resurrect();
		if( !pUser.dead )
		{
			pUser.SetTag( "VetAnkhNextUse", String( now + 3600 ));
			TriggerEvent( 8002, "ResurrectFamePenalty", pUser );
			TriggerEvent( 8002, "ResurrectMurderPenalty", pUser );
			pUser.StaticEffect( 0x376a, 10, 16 );
			pUser.SoundEffect( 0x214, true );
			socket.SysMessage( GetDictionaryEntry( 390, socket.language )); // You have been resurrected.
		}
	}
	else if( button == 2 && !pUser.dead )
	{
		pUser.karmaLock = !pUser.karmaLock;
		socket.SysMessage( GetDictionaryEntry( pUser.karmaLock ? 5752 : 5753, socket.language )); // Karma locked/unlocked.
	}
}
