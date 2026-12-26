/// <reference path="../definitions.d.ts" />
// @ts-check

// The reward cannon is decorative: its shots produce effects, not combat damage.
// Charges and placement survive redeeding because they live on the original item.
function CanUseVetCannon( pUser, cannon )
{
	if( !ValidateObject( pUser ) || pUser.dead || !ValidateObject( cannon ) ||
		!cannon.GetTag( "VetDecorationPlaced" ) || !cannon.GetTag( "vetDecorationCannon" ) ||
		!cannon.isLockedDown || !cannon.InRange( pUser, 2 ) || !pUser.CanSee( cannon ))
		return false;
	var house = cannon.multi;
	return ValidateObject( house ) && ( house.IsOwner( pUser ) || house.IsOnOwnerList( pUser ) || house.IsOnFriendList( pUser )) &&
		EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "ml" );
}

function UseVetCannon( pUser, cannon )
{
	if( !pUser.socket || !CanUseVetCannon( pUser, cannon ))
		return false;
	pUser.SetTempTag( "VetCannon", cannon.serial );
	if( Number( cannon.GetTag( "VetCannonCharges" ) || 0 ) > 0 )
		pUser.socket.CustomTarget( 0, "Select a location for the decorative shot." );
	else
		pUser.socket.CustomTarget( 1, "Select a full keg of explosion potions in your backpack to recharge the cannon." );
	return false;
}

// Kegs store the underlying DFN section IDs, not the named creation aliases.
function VetCannonKegCharges( keg )
{
	if( !ValidateObject( keg ) || keg.id != 0x1940 || Number( keg.GetTag( "potionCount" )) != 100 )
		return 0;
	var potion = String( keg.GetTag( "potionSectionID" )).toLowerCase();
	return potion == "0x0f0d" ? 5 : potion == "0x0f0d-b" ? 10 : potion == "0x0f0d-c" ? 15 : 0;
}

function onCallback0( socket, target )
{
	var pUser = socket.currentChar;
	var cannon = CalcItemFromSer( Number( pUser.GetTempTag( "VetCannon" )));
	pUser.SetTempTag( "VetCannon", null );
	if( !CanUseVetCannon( pUser, cannon ) || socket.GetWord( 11 ) == 0xffff )
		return;
	var charges = Number( cannon.GetTag( "VetCannonCharges" ) || 0 );
	var x = socket.GetWord( 11 ), y = socket.GetWord( 13 ), z = socket.GetSByte( 16 );
	if( ValidateObject( target ))
	{
		if( target.worldnumber != pUser.worldnumber || target.instanceID != pUser.instanceID || ( target.isItem && target.container ))
			return;
		x = target.x; y = target.y; z = target.z;
	}
	if( charges <= 0 || DistanceBetween( pUser.x, pUser.y, x, y ) > 12 || !pUser.CanSee( x, y, z ))
		return;
	cannon.SetTag( "VetCannonCharges", charges - 1 );
	cannon.SoundEffect( 0x11b, true );
	DoStaticEffect( x, y, z, 0x36b0, 8, 16, false );
	socket.SysMessage( "Remaining charges: " + ( charges - 1 ));
}

function onCallback1( socket, target )
{
	var pUser = socket.currentChar;
	var cannon = CalcItemFromSer( Number( pUser.GetTempTag( "VetCannon" )));
	pUser.SetTempTag( "VetCannon", null );
	if( !CanUseVetCannon( pUser, cannon ) || Number( cannon.GetTag( "VetCannonCharges" ) || 0 ) > 0 ||
		!ValidateObject( target ) || !target.isItem || GetPackOwner( target, 0 ) != pUser ||
		!VetCannonKegCharges( target ))
		return;
	var charges = VetCannonKegCharges( target );
	if( !charges )
	{
		socket.SysMessage( "You need a full keg of explosion potions." );
		return;
	}
	// Deliberately ask for confirmation before consuming the entire keg.
	pUser.SetTempTag( "VetCannon", cannon.serial );
	pUser.SetTempTag( "VetCannonKeg", target.serial );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 330, 145, 2600 );
	gump.AddText( 20, 20, 1152, "Consume this full potion keg?" );
	gump.AddButton( 20, 65, 4005, 4007, 1, 0, 1 );
	gump.AddText( 55, 65, 1152, "Recharge (" + charges + " charges)" );
	gump.AddButton( 20, 100, 4017, 4019, 1, 0, 0 );
	gump.AddText( 55, 100, 1152, "Cancel" );
	gump.Send( socket );
	gump.Free();
}

function onGumpPress( socket, button )
{
	var pUser = socket.currentChar;
	var cannon = CalcItemFromSer( Number( pUser.GetTempTag( "VetCannon" )));
	var keg = CalcItemFromSer( Number( pUser.GetTempTag( "VetCannonKeg" )));
	pUser.SetTempTag( "VetCannon", null );
	pUser.SetTempTag( "VetCannonKeg", null );
	if( button != 1 || !CanUseVetCannon( pUser, cannon ) || Number( cannon.GetTag( "VetCannonCharges" ) || 0 ) > 0 ||
		!ValidateObject( keg ) || GetPackOwner( keg, 0 ) != pUser || !VetCannonKegCharges( keg ))
		return;
	var charges = VetCannonKegCharges( keg );
	if( charges > 0 )
	{
		keg.Delete();
		cannon.SetTag( "VetCannonCharges", charges );
		socket.SysMessage( "Your cannon is recharged." );
	}
}
