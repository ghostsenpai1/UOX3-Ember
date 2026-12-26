/// <reference path="../definitions.d.ts" />
// @ts-check

// Place the existing single-piece decoration graphics already configured in DFN.
// Wall decorations require the corresponding north/west wall; floor pieces do not.
function onUseChecked( pUser, deed )
{
	var socket = pUser.socket;
	if( !socket || !ValidateObject( deed ))
		return false;
	if( deed.GetTag( "VetDecorationPlaced" ))
	{
		// A decorative flame is visual only; never attach the dungeon trap's damage script.
		if( deed.GetTag( "vetDecorationFlame" ) && deed.isLockedDown && deed.InRange( pUser, 2 ))
		{
			deed.StaticEffect( deed.id + 2, 10, 20 );
			deed.SoundEffect( 0x54, true );
		}
		socket.SysMessage( "Use an axe to return this decoration to deed form." );
		return false;
	}
	if( GetPackOwner( deed, 0 ) != pUser )
	{
		socket.SysMessage( GetDictionaryEntry( 1763, socket.language )); // That item must be in your backpack before it can be used.
		return false;
	}
	if( TriggerEvent( 7602, "CanUseVeteranRewardItem", pUser, deed ) === false )
		return false;
	var options = String( deed.GetTag( "vetDecorationGraphics" ) || "" ).split( "," );
	if( !parseInt( options[0], 16 ))
		return false;
	pUser.SetTempTag( "VetDecorationDeed", deed.serial );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 380, 320, 2600 );
	gump.AddText( 20, 15, 1152, "Select a decoration" );
	for( var i = 0; i < options.length; i++ )
	{
		var x = 20 + ( i % 3 ) * 115;
		var y = 45 + Math.floor( i / 3 ) * 85;
		gump.AddPicture( x + 20, y, parseInt( options[i], 16 ));
		gump.AddButton( x, y + 52, 4005, 4007, 1, 0, i + 1 );
	}
	gump.Send( socket );
	gump.Free();
	return false;
}

function onGumpPress( socket, button )
{
	var pUser = socket.currentChar;
	if( !ValidateObject( pUser ))
		return;
	var deed = CalcItemFromSer( Number( pUser.GetTempTag( "VetDecorationDeed" )));
	if( button == 0 || !ValidateObject( deed ) || GetPackOwner( deed, 0 ) != pUser )
		return;
	var graphics = String( deed.GetTag( "vetDecorationGraphics" ) || "" ).split( "," );
	var art = parseInt( graphics[button - 1], 16 );
	if( !art || deed.GetTag( "VetDecorationPlaced" ))
		return;
	pUser.SetTempTag( "VetDecorationChoice", button - 1 );
	socket.CustomTarget( 0, "Where would you like to place the decoration?" );
}

// Prevent individual pieces being removed or carried after a house release.
// The axe handler returns the intact decoration to deed form instead.
function onPickup( decoration, pUser )
{
	if( decoration.GetTag( "VetDecorationPlaced" ))
	{
		if( pUser.socket )
			pUser.socket.SysMessage( "Return the decoration to deed form before moving it." );
		return false;
	}
	return true;
}

function onCallback0( socket, target )
{
	var pUser = socket.currentChar;
	if( !ValidateObject( pUser ))
		return;
	var deed = CalcItemFromSer( Number( pUser.GetTempTag( "VetDecorationDeed" )));
	var choice = Number( pUser.GetTempTag( "VetDecorationChoice" ));
	pUser.SetTempTag( "VetDecorationDeed", null );
	pUser.SetTempTag( "VetDecorationChoice", null );
	if( socket.GetWord( 11 ) == 0xffff || !ValidateObject( deed ) ||
		GetPackOwner( deed, 0 ) != pUser || deed.GetTag( "VetDecorationPlaced" ) ||
		TriggerEvent( 7602, "CanUseVeteranRewardItem", pUser, deed ) === false )
		return;
	var graphics = String( deed.GetTag( "vetDecorationGraphics" ) || "" ).split( "," );
	var art = parseInt( graphics[choice], 16 );
	if( !art )
		return;
	var x = socket.GetWord( 11 ), y = socket.GetWord( 13 ), z = socket.GetSByte( 16 );
	if( ValidateObject( target ))
	{
		if( !target.isItem || target.container || target.worldnumber != pUser.worldnumber ||
			target.instanceID != pUser.instanceID )
			return;
		x = target.x; y = target.y; z = target.z + GetTileHeight( target.id );
	}
	var house = FindMulti( x, y, z, pUser.worldnumber, pUser.instanceID );
	if( !ValidateObject( house ) || house.IsBoat() || !house.IsInMulti( pUser ) ||
		!( house.IsOwner( pUser ) || house.IsOnOwnerList( pUser )) ||
		DistanceBetween( pUser.x, pUser.y, x, y ) > 3 || !pUser.CanSee( x, y, z ) )
	{
		socket.SysMessage( "Choose a nearby location in your own house." );
		return;
	}
	var twoPiece = !!deed.GetTag( "vetDecorationTwoPiece" );
	if( house.lockdowns + ( twoPiece ? 2 : 1 ) > house.maxLockdowns )
	{
		socket.SysMessage( GetDictionaryEntry( 1895, socket.language )); // This house cannot have any additional lockdowns!
		return;
	}
	// For two-piece floor decorations, both tiles must belong to this house.
	var childX = x - ( choice == 1 ? 1 : 0 );
	var childY = y - ( choice == 0 ? 1 : 0 );
	var child = null;
	if( twoPiece )
	{
		if( FindMulti( childX, childY, z, pUser.worldnumber, pUser.instanceID ) != house )
			return;
		child = CreateBlankItem( socket, pUser, 1, deed.name, choice == 0 ? art + 1 : art - 1, deed.color, "ITEM", false );
		if( !ValidateObject( child ))
			return;
		child.SetLocation( childX, childY, z, pUser.worldnumber, pUser.instanceID );
		child.SetTag( "VetDecorationParent", deed.serial );
		child.SetTag( "VetDecorationPlaced", 1 );
		child.SetTag( "addon", 1 );
		child.AddScriptTrigger( 7610 );
		house.LockDownItem( child );
		if( !child.isLockedDown )
		{
			child.Delete();
			return;
		}
		deed.SetTag( "VetDecorationChild", child.serial );
	}
	if( deed.GetTag( "vetDecorationWall" ))
	{
		var north = CheckDynamicFlag( x, y - 1, z, pUser.worldnumber, pUser.instanceID, 4 );
		var west = CheckDynamicFlag( x - 1, y, z, pUser.worldnumber, pUser.instanceID, 4 );
		if( !( choice % 2 == 0 ? north : west ))
		{
			socket.SysMessage( GetDictionaryEntry( 5501, socket.language )); // The decoration must be placed next to a wall.
			return;
		}
	}
	// Reuse the deed object itself, preserving its original reward metadata.
	deed.SetTag( "VetDecorationPlaced", 1 );
	deed.SetTag( "addon", 1 );
	deed.id = art;
	deed.container = null;
	deed.SetLocation( x, y, z, pUser.worldnumber, pUser.instanceID );
	// Avoid obstructing a door; this also protects the second tile of a multi-piece decoration.
	var blocked = AreaItemFunction( "VetDecorationDoorNearby", deed, 1, socket ) > 0 ||
		( ValidateObject( child ) && AreaItemFunction( "VetDecorationDoorNearby", child, 1, socket ) > 0 );
	if( !blocked )
		house.LockDownItem( deed );
	else
		socket.SysMessage( GetDictionaryEntry( 1890, socket.language )); // You cannot lock down blocking items adjacent to a door.
	if( !deed.isLockedDown )
	{
		if( ValidateObject( child ))
		{
			house.ReleaseItem( child );
			child.Delete();
			deed.SetTag( "VetDecorationChild", null );
		}
		deed.id = 0x14f0;
		deed.SetTag( "VetDecorationPlaced", null );
		deed.SetTag( "addon", null );
		deed.container = pUser.pack;
	}
	deed.Refresh();
}

function VetDecorationDoorNearby( decoration, item )
{
	return ValidateObject( item ) && ( item.type == 12 || item.type == 13 ) &&
		Math.abs( decoration.z - item.z ) < 20;
}

// Called by the existing axe script; reuse the object so claiming history and
// eligibility tags are never lost while redeeding.
function RedeedVetDecoration( pUser, decoration )
{
	if( !ValidateObject( decoration ))
		return false;
	var parentSerial = Number( decoration.GetTag( "VetDecorationParent" ) || 0 );
	if( parentSerial )
	{
		decoration = CalcItemFromSer( parentSerial );
		if( !ValidateObject( decoration ))
			return false;
	}
	var house = decoration.multi;
	if( !ValidateObject( house ) || !house.IsOwner( pUser ) || !decoration.InRange( pUser, 2 ) ||
		!ValidateObject( pUser.pack ) || pUser.pack.totalItemCount >= pUser.pack.maxItems )
		return false;
	var childSerial = Number( decoration.GetTag( "VetDecorationChild" ) || 0 );
	if( childSerial )
	{
		var child = CalcItemFromSer( childSerial );
		if( ValidateObject( child ) && Number( child.GetTag( "VetDecorationParent" )) == decoration.serial )
		{
			house.ReleaseItem( child );
			child.Delete();
		}
		decoration.SetTag( "VetDecorationChild", null );
	}
	house.ReleaseItem( decoration );
	decoration.id = 0x14f0;
	decoration.SetTag( "VetDecorationPlaced", null );
	decoration.SetTag( "addon", null );
	decoration.movable = 1;
	decoration.container = pUser.pack;
	decoration.Refresh();
	return true;
}
