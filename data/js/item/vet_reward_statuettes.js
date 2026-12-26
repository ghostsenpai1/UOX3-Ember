/// <reference path="../definitions.d.ts" />
// @ts-check

// Existing monster statuettes can be switched on or off by a house owner.
// The sound is configured in DFN using the creature's existing idle sound.
function onUseChecked( pUser, statue )
{
	var socket = pUser.socket;
	if( !socket || !ValidateObject( statue ))
		return false;
	if( TriggerEvent( 7602, "CanUseVeteranRewardItem", pUser, statue ) === false )
		return false;
	var house = statue.multi;
	if( !statue.isLockedDown || !ValidateObject( house ) || house.IsBoat() ||
		!statue.InRange( pUser, 2 ) || !( house.IsOwner( pUser ) || house.IsOnOwnerList( pUser )))
	{
		socket.SysMessage( "You must lock down the statuette in a house you own to use it." );
		return false;
	}
	var enabled = !statue.GetTag( "vetStatuetteActive" );
	statue.SetTag( "vetStatuetteActive", enabled ? 1 : 0 );
	// Movement detection is controlled by the first byte of MORE.
	statue.SetMoreVar( "more", 1, enabled ? 2 : 0 );
	socket.SysMessage( enabled ? "You activate the statuette." : "You deactivate the statuette." );
	return false;
}

// Play a sound only as a visible, living player enters the detection radius.
// Ignore people walking around within the radius and throttle repeat sounds.
function onMoveDetect( statue, pChar, rangeToChar, oldCharX, oldCharY )
{
	if( !ValidateObject( statue ) || !ValidateObject( pChar ) || pChar.npc || pChar.dead ||
		pChar.visible != 0 || !statue.isLockedDown || !statue.GetTag( "vetStatuetteActive" ) ||
		!ValidateObject( statue.multi ) || rangeToChar > 2 ||
		Math.max( Math.abs( statue.x - oldCharX ), Math.abs( statue.y - oldCharY )) <= 2 )
		return true;
	var sound = parseInt( statue.GetTag( "vetStatuetteSound" ), 10 );
	var now = GetCurrentClock();
	if( sound > 0 && now >= Number( statue.GetTempTag( "vetStatuetteNextSound" ) || 0 ))
	{
		statue.SetTempTag( "vetStatuetteNextSound", now + 2000 );
		statue.SoundEffect( sound, true );
	}
	return true;
}
