/// <reference path="../definitions.d.ts" />
// @ts-check

// Place the existing single-piece decoration graphics already configured in DFN.
// Wall decorations require the corresponding north/west wall; floor pieces do not.
function onUseUnChecked( pUser, deed )
{
	// Resurrection must be handled before the engine rejects dead users.
	if( !ValidateObject( deed ) || !deed.GetTag( "VetDecorationPlaced" ))
		return true;
	var parent = Number( deed.GetTag( "VetDecorationParent" ) || 0 );
	if( parent )
		deed = CalcItemFromSer( parent );
	if( ValidateObject( deed ) && deed.GetTag( "vetDecorationAnkh" ))
		return TriggerEvent( 7613, "UseVetAnkh", pUser, deed );
	return true;
}

function onUseChecked( pUser, deed )
{
	var socket = pUser.socket;
	if( !socket || !ValidateObject( deed ))
		return false;
	if( deed.GetTag( "VetDecorationPlaced" ))
	{
		var parent = Number( deed.GetTag( "VetDecorationParent" ) || 0 );
		if( parent )
			deed = CalcItemFromSer( parent );
		if( !ValidateObject( deed ))
			return false;
		if( deed.GetTag( "vetResourceKind" ))
			return TriggerEvent( 7611, "CollectVetResource", pUser, deed );
		if( deed.GetTag( "vetDecorationCannon" ))
			return TriggerEvent( 7612, "UseVetCannon", pUser, deed );
		if( deed.GetTag( "GothicDecorKind" ))
			return TriggerEvent( 7703, "UseGothicDecor", pUser, deed );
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
	if( deed.GetTag( "vetDecorationPlacedName" ) && options.length == 1 )
	{
		pUser.SetTempTag( "VetDecorationChoice", 0 );
		socket.CustomTarget( 0, "Where would you like to place the decoration?" );
		return false;
	}
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 380, 320, 2600 );
	gump.AddText( 20, 15, 1152, "Select a decoration" );
	for( var i = 0; i < options.length; i++ )
	{
		var x = 20 + ( i % 3 ) * 115;
		var y = 45 + Math.floor( i / 3 ) * 85;
		if( deed.GetTag( "GothicDecorKind" ) && deed.color )
			gump.AddPictureColor( x + 20, y, parseInt( options[i], 16 ), deed.color );
		else
			gump.AddPicture( x + 20, y, parseInt( options[i], 16 ));
		gump.AddButton( x, y + 52, 4005, 4007, 1, 0, i + 1 );
		if( deed.GetTag( "vetResourceKind" ) == "cart" )
			gump.AddText( x + 30, y + 53, 1152, i < 2 ? "Ingots" : "Gems" );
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
	var pieces = [];
	var layouts = String( deed.GetTag( "vetDecorationLayouts" ) || "" ).split( "|" );
	if( layouts[choice] )
	{
		var layout = layouts[choice].split( ";" );
		for( var i = 0; i < layout.length; i++ )
		{
			var part = layout[i].split( ":" );
			if( part.length != 3 || !parseInt( part[0], 16 ) || isNaN( Number( part[1] )) || isNaN( Number( part[2] )))
				return;
			pieces.push( [parseInt( part[0], 16 ), Number( part[1] ), Number( part[2] )] );
		}
	}
	else if( twoPiece )
		pieces.push( [choice == 0 ? art + 1 : art - 1, choice == 1 ? -1 : 0, choice == 0 ? -1 : 0] );
	if( house.lockdowns + 1 + pieces.length > house.maxLockdowns )
	{
		socket.SysMessage( GetDictionaryEntry( 1895, socket.language )); // This house cannot have any additional lockdowns!
		return;
	}
	// Every component must belong to the same house before anything is created.
	for( var i = 0; i < pieces.length; i++ )
		if( FindMulti( x + pieces[i][1], y + pieces[i][2], z, pUser.worldnumber, pUser.instanceID ) != house )
			return;
	if( deed.GetTag( "vetDecorationWall" ))
	{
		var wallSide = Number( deed.GetTag( "vetDecorationWallSide" ) || 0 );
        var northSide = wallSide ? wallSide == 1 : choice % 2 == 0;
        if( !VetDecorationHasWall( pUser, x - (northSide ? 0 : 1), y - (northSide ? 1 : 0), z ))
		{
			socket.SysMessage( GetDictionaryEntry( 5501, socket.language )); // The decoration must be placed next to a wall.
			return;
		}
		// A wide banner needs a supporting wall at every component, not merely
		// at its anchor tile.
		for( var i = 0; i < pieces.length; i++ )
		{
			var wallX = x + pieces[i][1] - ( northSide ? 0 : 1 );
			var wallY = y + pieces[i][2] - ( northSide ? 1 : 0 );
			if( !VetDecorationHasWall( pUser, wallX, wallY, z ))
			{
				socket.SysMessage( GetDictionaryEntry( 5501, socket.language )); // The decoration must be placed next to a wall.
				return;
			}
		}
	}
	var placedName = deed.GetTag( "vetDecorationPlacedName" );
	var children = [];
	for( var i = 0; i < pieces.length; i++ )
	{
		var child = CreateBlankItem( socket, pUser, 1, placedName || deed.name, pieces[i][0], deed.color, "ITEM", false );
		if( !ValidateObject( child ))
		{
			DeleteVetDecorationChildren( house, children );
			return;
		}
		child.SetLocation( x + pieces[i][1], y + pieces[i][2], z, pUser.worldnumber, pUser.instanceID );
		child.SetTag( "VetDecorationParent", deed.serial );
		child.SetTag( "VetDecorationPlaced", 1 );
		child.SetTag( "addon", 1 );
		child.AddScriptTrigger( 7610 );
		children.push( child );
		if( AreaItemFunction( "VetDecorationDoorNearby", child, 1, socket ) == 0 )
			house.LockDownItem( child );
		if( !child.isLockedDown )
		{
			DeleteVetDecorationChildren( house, children );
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
	var blocked = AreaItemFunction( "VetDecorationDoorNearby", deed, 1, socket ) > 0;
	if( !blocked )
		house.LockDownItem( deed );
	else
		socket.SysMessage( GetDictionaryEntry( 1890, socket.language )); // You cannot lock down blocking items adjacent to a door.
	if( !deed.isLockedDown )
	{
		DeleteVetDecorationChildren( house, children );
		deed.id = 0x14f0;
		deed.SetTag( "VetDecorationPlaced", null );
		deed.SetTag( "addon", null );
		deed.movable = 1;
		deed.container = pUser.pack;
	}
	else
	{
		if( placedName )
		{
			deed.SetTag( "VetDecorationOriginalName", deed.name );
			deed.name = placedName;
		}
		var serials = [];
		for( var i = 0; i < children.length; i++ )
			serials.push( children[i].serial );
		deed.SetTag( "VetDecorationChildren", serials.join( "," ));
		deed.SetTag( "VetDecorationChoice", choice );
		if( deed.GetTag( "vetResourceKind" ))
			TriggerEvent( 7611, "StartVetResource", deed );
		if( deed.GetTag( "GothicDecorKind" ))
			TriggerEvent( 7703, "StartGothicDecor", deed );
	}
	deed.Refresh();
}

// House walls may be map statics or dynamic/custom multi components.
function VetDecorationHasWall( pUser, x, y, z )
{
    return CheckDynamicFlag( x, y, z, pUser.worldnumber, pUser.instanceID, 4 ) ||
        CheckStaticFlag( x, y, z, pUser.worldnumber, 4 );
}

// Roll back all newly created pieces if any component cannot be placed.
function DeleteVetDecorationChildren( house, children )
{
	for( var i = 0; i < children.length; i++ )
	{
		if( ValidateObject( children[i] ))
		{
			if( children[i].isLockedDown )
				house.ReleaseItem( children[i] );
			children[i].Delete();
		}
	}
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
	return PackVetDecoration( decoration, house, pUser.pack );
}

// Native customization validates the owner, design and crate before invoking this.
// Reuse the same object to retain reward eligibility, resource stock, hues and scripts.
function onHousePackDecoration( decoration, house, crate )
{
    if( !ValidateObject( decoration ) || !ValidateObject( house ) || !ValidateObject( crate ) ||
        Number( decoration.GetTag( "AosRelocationHouse" )) != house.serial ||
        Number( crate.GetTag( "AosMovingCrateHouse" )) != house.serial ||
        !decoration.GetTag( "VetDecorationPlaced" ) || decoration.GetTag( "VetDecorationParent" ))
        return false;
    return PackVetDecoration( decoration, house, crate );
}

function PackVetDecoration( decoration, house, destination )
{
	var childSerial = Number( decoration.GetTag( "VetDecorationChild" ) || 0 );
	var childSerials = String( decoration.GetTag( "VetDecorationChildren" ) || "" ).split( "," );
	var children = [];
	for( var i = 0; i < childSerials.length; i++ )
	{
		if( !Number( childSerials[i] ))
			continue;
		var linkedChild = CalcItemFromSer( Number( childSerials[i] ));
		if( ValidateObject( linkedChild ) && Number( linkedChild.GetTag( "VetDecorationParent" )) == decoration.serial )
			children.push( linkedChild );
	}
	DeleteVetDecorationChildren( house, children );
	decoration.SetTag( "VetDecorationChildren", null );
	if( decoration.GetTag( "vetResourceKind" ))
		TriggerEvent( 7611, "StopVetResource", decoration );
	if( decoration.GetTag( "GothicDecorKind" ))
		TriggerEvent( 7703, "StopGothicDecor", decoration );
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
	var originalName = decoration.GetTag( "VetDecorationOriginalName" );
	if( originalName )
	{
		decoration.name = originalName;
		decoration.SetTag( "VetDecorationOriginalName", null );
	}
	decoration.SetTag( "VetDecorationPlaced", null );
	decoration.SetTag( "addon", null );
	decoration.movable = 1;
	decoration.container = destination;
	decoration.Refresh();
	return true;
}
