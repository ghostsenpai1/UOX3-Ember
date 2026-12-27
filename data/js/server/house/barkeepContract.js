// Player-owned barkeeps were introduced in Third Dawn (Publish 13).
function onUseChecked( pUser, deed )
{
    if( !ValidateObject( pUser ) || !pUser.socket || pUser.dead || !ValidateObject( deed )) return false;
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "td" )) return false;
    var owner = GetPackOwner( deed, 0 );
    var container = deed.container;
    while( ValidateObject( container ) && container.isItem && container.layer != 0x15 && container.layer != 0x1D )
        container = container.container;
    if( owner != pUser || !ValidateObject( container ) || !container.isItem || container.layer != 0x15 )
    {
        pUser.SysMessage( "The contract must be in your backpack." );
        return false;
    }
    var house = pUser.multi;
    var aos = EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
    if( !ValidateObject( house ) || house.IsBoat() || !house.IsInMulti( pUser ) || !house.isPublic ||
        ( aos ? house.AosHouseRole( pUser ) < 4 : !house.IsOwner( pUser )))
    {
        pUser.SysMessage( "Only the owner of a public house may hire a barkeep there." );
        return false;
    }
    if( house.barkeeps >= 2 || ( aos && house.aosCustomizationActive ))
    {
        pUser.SysMessage( "You cannot hire another barkeep in this house right now." );
        return false;
    }
    if( AreaCharacterFunction( "BarkeepOccupied", pUser, 0, pUser.socket ) ||
        AreaItemFunction( "BarkeepDoor", pUser, 3, pUser.socket ))
    {
        pUser.SysMessage( "Choose an empty floor location away from doors." );
        return false;
    }
    var npc = SpawnNPC( "playerbarkeep", pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID );
    if( !ValidateObject( npc )) return false;
    npc.aitype = 18;
    npc.owner = pUser;
    npc.vulnerable = false;
    npc.frozen = true;
    npc.direction = pUser.direction;
    npc.title = "the barkeeper";
    if( !house.AddVendor( npc ))
    {
        npc.Delete();
        return false;
    }
    deed.Delete();
    npc.TextMessage( "Welcome! I am ready to serve your guests." );
    return false;
}

function BarkeepOccupied( user, other )
{
    return ValidateObject( other ) && other != user && other.npc && Math.abs( other.z - user.z ) < 16 &&
        other.x == user.x && other.y == user.y;
}

function BarkeepDoor( user, item )
{
    if( !ValidateObject( item ) || ( item.type != 12 && item.type != 13 ) || Math.abs( item.z - user.z ) >= 20 )
        return false;
    var x = item.x, y = item.y;
    if( item.isDoorOpen )
    {
        x -= Number( item.GetTag( "DOOR_X" ) || 0 );
        y -= Number( item.GetTag( "DOOR_Y" ) || 0 );
    }
    return Math.max( Math.abs( x - user.x ), Math.abs( y - user.y )) <= 1;
}
