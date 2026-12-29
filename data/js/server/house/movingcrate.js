// AoS house moving crate interaction. Native packet checks also protect nested items.
const movingCrateTimer = 1;
const movingCrateLifetime = 5 * 60 * 1000;
const getVendorMenuEntry = 0x6204;
const vendorPageSize = 8;

function MovingCrateRoot( item )
{
	while( ValidateObject( item ) && item.isItem )
	{
		if( item.GetTag( "AosMovingCrateHouse" ))
			return item;
		item = item.container;
	}
	return null;
}

function MovingCrateHouse( crate )
{
	if( !ValidateObject( crate )) return null;
	var house = CalcItemFromSer( parseInt( crate.GetTag( "AosMovingCrateHouse" ), 10 ) || 0 );
	if( !ValidateObject( house ) || Number( house.GetTag( "AosMovingCrate" )) != crate.serial )
		return null;
	return house;
}

function MovingCrateForHouse( house )
{
	if( !ValidateObject( house )) return null;
	var crate = CalcItemFromSer( parseInt( house.GetTag( "AosMovingCrate" ), 10 ) || 0 );
	return ValidateObject( crate ) && MovingCrateHouse( crate ) == house ? crate : null;
}

function CanUseMovingCrate( pUser, crate )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" )) return false;
	var house = MovingCrateHouse( crate );
	return ValidateObject( pUser ) && ValidateObject( house ) && !house.aosCustomizationActive && house.AosHouseRole( pUser ) >= 4;
}

function RemoveEmptyPackingBoxes( crate )
{
	var empty = [];
	for( var box = crate.FirstItem(); !crate.FinishedItems(); box = crate.NextItem() )
		if( ValidateObject( box ) && box.GetTag( "AosPackingBox" ) && box.totalItemCount == 0 )
			empty.push( box );
	for( var i = 0; i < empty.length; ++i )
		if( ValidateObject( empty[i] )) empty[i].Delete();
	var house = MovingCrateHouse( crate );
	if( crate.totalItemCount == 0 && ( !ValidateObject( house ) || house.aosStoredVendors + house.aosStoredBarkeeps == 0 ))
	{
		if( ValidateObject( house )) house.SetTag( "AosMovingCrate", null );
		crate.Delete();
		return true;
	}
	return false;
}

function ResetMovingCrateTimer( crate )
{
	crate.SetTempTag( "AosCrateHideAt", String( Date.now() + movingCrateLifetime ));
	crate.KillJSTimer( movingCrateTimer, 15010 );
	crate.StartTimer( 2000, movingCrateTimer, 15010 );
}

function RelocateMovingCrate( pUser, house )
{
	var crate = MovingCrateForHouse( house );
	if( !CanUseMovingCrate( pUser, crate ) || pUser.socket == null ) return false;
	if( pUser.multi != house )
	{
		pUser.SysMessage( "Stand inside your house to relocate the moving crate." );
		return false;
	}
	if( RemoveEmptyPackingBoxes( crate ))
	{
		pUser.SysMessage( "The moving crate is empty." );
		return false;
	}
	crate.Teleport( pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID );
	crate.visible = 0;
	crate.Refresh();
	ResetMovingCrateTimer( crate );
	pUser.socket.OpenContainer( crate );
	return true;
}

function onUseChecked( pUser, item )
{
	var crate = MovingCrateRoot( item );
	if( !CanUseMovingCrate( pUser, crate ) || crate.visible != 0 || !pUser.InRange( crate, 2 ))
	{
		pUser.SysMessage( "Only the house owner may access this moving crate." );
		return false;
	}
	ResetMovingCrateTimer( crate );
	pUser.socket.OpenContainer( item );
	return false;
}

function onDropItemOnItem( dropped, pUser, dest )
{
	pUser.SysMessage( "You cannot place items into a house moving crate." );
	return 0;
}

function onTimer( crate, timerID )
{
	if( timerID != movingCrateTimer || !ValidateObject( crate ) || !crate.GetTag( "AosMovingCrateHouse" )) return;
	if( RemoveEmptyPackingBoxes( crate )) return;
	var expires = Number( crate.GetTempTag( "AosCrateHideAt" ));
	if( !expires || Date.now() >= expires )
	{
		crate.visible = 3;
		crate.Refresh();
		return;
	}
	crate.StartTimer( 2000, movingCrateTimer, 15010 );
}

// The native list filters by current house, vendor ownership, and house-owner access.
// Native placement rechecks the same conditions when the gump response is received.
function StoredVendorList( pUser, house )
{
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" ) ||
        !ValidateObject( pUser ) || pUser.npc || pUser.dead || !pUser.socket ||
        !ValidateObject( house ) || house.IsBoat() || pUser.multi != house ||
        house.aosCustomizationActive || house.aosStoredVendors + house.aosStoredBarkeeps == 0 )
        return [];
    return house.AosStoredVendorList( pUser );
}

function StoredVendorMenuAvailable( socket, targObj )
{
    var pUser = socket.currentChar;
    return ValidateObject( pUser ) && targObj == pUser && StoredVendorList( pUser, pUser.multi ).length > 0;
}

function RequestGetVendorMenu( socket, targObj )
{
    if( !StoredVendorMenuAvailable( socket, targObj )) return false;
    return socket.SendSelfContextMenuEntry( getVendorMenuEntry, 6204 );
}

function SelectGetVendorMenu( socket, targObj, popupEntry )
{
    if( popupEntry != getVendorMenuEntry )
        return false;
    var pUser = socket.currentChar;
    if( ValidateObject( pUser ) && targObj == pUser )
        OpenStoredVendorGump( pUser, pUser.multi );
    return true; // Consume even a stale or forged selection of this reserved entry.
}

function NotifyStoredVendors( pUser, house )
{
    var count = StoredVendorList( pUser, house ).length;
    if( count )
        pUser.SysMessage( "There are " + count + " stored vendors or barkeeps available in this house. Stand at the desired location and choose Get Vendor from your own context menu." );
}

function OpenStoredVendorGump( pUser, house )
{
    var serials = StoredVendorList( pUser, house );
    if( !serials.length )
    {
        if( ValidateObject( pUser ) && pUser.socket )
            pUser.SysMessage( "You must be inside the house containing your stored staff." );
        return false;
    }
    // Save precisely the serials advertised, not indexes in a live vendor list.
    pUser.SetTempTag( "AosStoredVendorHouse", house.serial );
    pUser.SetTempTag( "AosStoredVendorChoices", serials.join( "," ));
    var gump = new Gump;
    gump.AddPage( 0 );
    gump.AddBackground( 0, 0, 370, 320, 5054 );
    gump.AddText( 25, 20, 1152, "Stored Vendors and Barkeeps" );
    gump.AddText( 25, 42, 1152, "Choose staff to place at your feet." );
    gump.AddButton( 25, 280, 4017, 4019, 1, 0, 0 );
    gump.AddText( 60, 280, 1152, "Cancel" );
    for( var i = 0; i < serials.length; i++ )
    {
        var page = Math.floor( i / vendorPageSize ) + 1;
        var row = i % vendorPageSize;
        if( row == 0 )
        {
            gump.AddPage( page );
            if( page > 1 )
            {
                gump.AddButton( 175, 280, 4014, 4016, 0, page - 1, 0 );
                gump.AddText( 204, 280, 1152, "Prev" );
            }
            if( i + vendorPageSize < serials.length )
            {
                gump.AddButton( 275, 280, 4005, 4007, 0, page + 1, 0 );
                gump.AddText( 304, 280, 1152, "Next" );
            }
        }
        var vendor = CalcCharFromSer( serials[i] );
        if( !ValidateObject( vendor )) continue;
        var y = 72 + row * 24;
        gump.AddButton( 25, y, 4005, 4007, 1, 0, 100 + i );
        gump.AddText( 60, y, 1152, vendor.name + ( vendor.aitype == 18 ? " (barkeep)" : " (vendor)" ));
    }
    gump.Send( pUser );
    gump.Free();
    return true;
}

function onGumpPress( socket, button, gumpData )
{
    var pUser = socket.currentChar;
    if( !ValidateObject( pUser )) return;
    var houseSerial = Number( pUser.GetTempTag( "AosStoredVendorHouse" ) || 0 );
    var choices = String( pUser.GetTempTag( "AosStoredVendorChoices" ) || "" ).split( "," );
    pUser.SetTempTag( "AosStoredVendorHouse", null );
    pUser.SetTempTag( "AosStoredVendorChoices", null );
    if( button < 100 || button - 100 >= choices.length || !houseSerial ) return;
    var house = CalcItemFromSer( houseSerial );
    var selected = Number( choices[button - 100] );
    var vendor = CalcCharFromSer( selected );
    if( !ValidateObject( house ) || !ValidateObject( vendor ) ||
        StoredVendorList( pUser, house ).indexOf( selected ) == -1 )
    {
        socket.SysMessage( "That staff member is no longer available here." );
        return;
    }
    if( house.AosRelocateVendor( pUser, vendor ))
        socket.SysMessage( "The staff member has been placed at your current location." );
    else
        socket.SysMessage( "Choose a clear floor location inside the house, then try again." );
}
