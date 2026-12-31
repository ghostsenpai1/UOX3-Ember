const barkeepTitles = [ "barkeeper", "baker", "chef", "innkeeper", "waiter", "alchemist", "architect", "bard", "blacksmith", "carpenter", "farmer", "fisher", "healer", "herbalist", "jeweler", "mage", "merchant", "miner", "scribe", "tailor", "tinker", "weaver" ];

function BarkeepAvailable( pUser, npc )
{
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "td" ) ||
        !ValidateObject( pUser ) || pUser.npc || pUser.dead || !pUser.socket ||
        !ValidateObject( npc ) || npc.aitype != 18 || npc.GetTag( "AosRelocationHouse" ) ||
        !pUser.InRange( npc, 3 ) || !pUser.CanSee( npc )) return false;
    var house = npc.multi;
    if( !ValidateObject( house ) || !house.isPublic || house.aosCustomizationActive ) return false;
    return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) ?
        house.AosHouseRole( pUser ) >= 0 : !house.IsOnBanList( pUser );
}

function BarkeepOwner( pUser, npc )
{
    if( !BarkeepAvailable( pUser, npc )) return false;
    var house = npc.multi;
    return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) ?
        house.AosHouseRole( pUser ) >= 4 : house.IsOwner( pUser );
}

function BarkeepBuy( pUser, npc )
{
    if( BarkeepAvailable( pUser, npc ) && !npc.GetTag( "BarkeepNoShop" ))
        pUser.socket.BuyFrom( npc );
}

function onCharDoubleClick( pUser, npc, nonMouseClickEvent )
{
    if( nonMouseClickEvent ) return true;
    if( BarkeepOwner( pUser, npc )) BarkeepGump( pUser, npc );
    else BarkeepBuy( pUser, npc );
    return false;
}

function onContextMenuRequest( socket, npc )
{
    var user = socket.currentChar;
    if( !BarkeepAvailable( user, npc )) return false;
    var entries = [];
    if( BarkeepOwner( user, npc )) entries.push( [0x6210, 6151] );
    if( !npc.GetTag( "BarkeepNoShop" )) entries.push( [0x6211, 6103] );
    if( !entries.length ) return false;
    var packet = new Packet();
    var length = 12 + entries.length * 8;
    packet.ReserveSize( length );
    packet.WriteByte( 0, 0xBF );
    packet.WriteShort( 1, length );
    packet.WriteShort( 3, 0x14 );
    packet.WriteShort( 5, 1 );
    packet.WriteLong( 7, npc.serial );
    packet.WriteByte( 11, entries.length );
    for( var i = 0; i < entries.length; i++ )
    {
        var offset = 12 + i * 8;
        packet.WriteShort( offset, entries[i][0] );
        packet.WriteShort( offset + 2, entries[i][1] );
        packet.WriteShort( offset + 4, 0x20 );
        packet.WriteShort( offset + 6, 0x03E0 );
    }
    socket.Send( packet );
    packet.Free();
    return false;
}

function onContextMenuSelect( socket, npc, entry )
{
    if( entry == 0x6210 && BarkeepOwner( socket.currentChar, npc )) BarkeepGump( socket.currentChar, npc );
    else if( entry == 0x6211 ) BarkeepBuy( socket.currentChar, npc );
    return false;
}

function onSpeech( speech, pUser, npc )
{
    if( !BarkeepAvailable( pUser, npc )) return 0;
    var words = speech.trim().toLowerCase();
    if( words == "buy" || words == npc.name.toLowerCase() + " buy" || words == "vendor buy" )
    {
        BarkeepBuy( pUser, npc );
        return 1;
    }
    if( words == "news" || words == npc.name.toLowerCase() + " news" )
    {
        if( !TriggerEvent( 8036, "SpeakTownNews", pUser, npc ))
            npc.TextMessage( "I have no news to share today.", false, 0, 0, pUser.serial );
        return 1;
    }
    if( words == "headlines" || words == npc.name.toLowerCase() + " headlines" )
    {
        if( TriggerEvent( 8036, "OpenTownNews", pUser, npc )) return 1;
    }
    for( var i = 0; i < 3; i++ )
    {
        var keyword = String( npc.GetTag( "BarkeepKeyword" + i ) || "" ).toLowerCase();
        var rumor = npc.GetTag( "BarkeepRumor" + i );
        if( keyword && rumor && words == keyword )
        {
            npc.TextMessage( String( rumor ));
            return 1;
        }
    }
    return 0;
}

function onDropItemOnNpc( pUser, npc, item )
{
    if( !BarkeepAvailable( pUser, npc ) || !ValidateObject( item ) || item.id != 0x0EED )
        return 0;
    var tip = npc.GetTag( "BarkeepTip" );
    if( !tip || item.amount < 1 || item.amount > 50 )
    {
        pUser.SysMessage( tip ? "The barkeep will not accept more than 50 gold." : "The barkeep has no rumor to offer for a tip." );
        return 0;
    }
    npc.TextMessage( String( tip ), false, 0, 0, pUser.serial );
    item.Delete();
    return 2;
}

function BarkeepButton( gump, x, y, id, label )
{
    gump.AddButton( x, y, 4005, 4007, 1, 0, id );
    gump.AddText( x + 35, y, 1152, label );
}

function BarkeepGump( pUser, npc, page )
{
    if( !BarkeepOwner( pUser, npc )) return;
    pUser.SetTempTag( "BarkeepManage", npc.serial );
    pUser.SetTempTag( "BarkeepPage", page || 0 );
    var gump = new Gump();
    gump.AddPage( 0 );
    gump.AddBackground( 0, 0, 460, 410, 5054 );
    gump.AddText( 25, 18, 1152, npc.name + " " + npc.title );
    if( page == 1 )
    {
        gump.AddText( 25, 45, 1152, "Choose an occupation" );
        for( var i = 0; i < barkeepTitles.length; i++ )
            BarkeepButton( gump, 25 + Math.floor( i / 11 ) * 210, 73 + ( i % 11 ) * 25, 100 + i, barkeepTitles[i] );
        BarkeepButton( gump, 25, 365, 1, "Back" );
    }
    else if( page == 2 )
    {
        gump.AddText( 25, 65, 1152, "Dismiss this barkeep permanently?" );
        BarkeepButton( gump, 25, 100, 90, "Confirm dismissal" );
        BarkeepButton( gump, 25, 145, 1, "Keep barkeep" );
    }
    else
    {
        for( var j = 0; j < 3; j++ )
        {
            var y = 55 + j * 65;
            BarkeepButton( gump, 25, y, 30 + j * 2, "Keyword " + (j + 1) + ": " + String( npc.GetTag( "BarkeepKeyword" + j ) || "(unset)" ).slice(0, 30) );
            BarkeepButton( gump, 25, y + 25, 31 + j * 2, "Rumor: " + String( npc.GetTag( "BarkeepRumor" + j ) || "(unset)" ).slice(0, 45) );
        }
        BarkeepButton( gump, 25, 250, 36, "Tip: " + String( npc.GetTag( "BarkeepTip" ) || "(unset)" ).slice(0, 45) );
        BarkeepButton( gump, 25, 285, 2, "Occupation" );
        BarkeepButton( gump, 235, 285, 3, "Change gender" );
        BarkeepButton( gump, 25, 315, 4, "Change clothing colors" );
        BarkeepButton( gump, 235, 315, 5, "Change facing" );
        BarkeepButton( gump, 25, 350, 37, "Rename" );
        BarkeepButton( gump, 235, 350, 6, "Dismiss" );
        BarkeepButton( gump, 25, 375, 7, "Change shirt style" );
    }
    gump.Send( pUser );
    gump.Free();
}

function onGumpPress( socket, button, gumpData )
{
    var user = socket.currentChar;
    var npc = CalcCharFromSer( Number( user.GetTempTag( "BarkeepManage" ) || 0 ));
    if( !BarkeepOwner( user, npc )) return;
    if( button == 0 ) { user.SetTempTag( "BarkeepManage", null ); return; }
    if( button == 2 ) { BarkeepGump( user, npc, 1 ); return; }
    if( button == 6 ) { BarkeepGump( user, npc, 2 ); return; }
    if( button == 90 )
    {
        if( Number( user.GetTempTag( "BarkeepPage" )) != 2 ) return;
        npc.multi.RemoveVendor( npc );
        npc.Delete();
        user.SetTempTag( "BarkeepManage", null );
        return;
    }
    if( button >= 100 && button < 100 + barkeepTitles.length )
    {
        npc.title = "the " + barkeepTitles[button - 100];
        npc.SetTag( "BarkeepNoShop", button >= 105 ? 1 : null );
    }
    else if( button == 3 )
    {
        npc.id = npc.id == 0x0190 ? 0x0191 : 0x0190;
        if( npc.id == 0x0191 )
        {
            var beard = npc.FindItemLayer( 0x10 );
            if( ValidateObject( beard )) beard.Delete();
        }
    }
    else if( button == 4 )
    {
        var hues = [0, 0x21, 0x59, 0x90, 0x145, 0x1C2, 0x35D, 0x455];
        var layers = [0x03, 0x04, 0x05, 0x0C, 0x11, 0x13, 0x16];
        for( var i = 0; i < layers.length; i++ )
        {
            var item = npc.FindItemLayer( layers[i] );
            if( ValidateObject( item )) { item.colour = hues[RandomNumber(0, hues.length - 1)]; item.Refresh(); }
        }
    }
    else if( button == 5 ) npc.direction = ( npc.direction + 1 ) % 8;
    else if( button == 7 )
    {
        var shirt = npc.FindItemLayer( 0x05 );
        var fancy = !ValidateObject( shirt ) || shirt.id != 0x1EFD;
        var replacement = CreateBlankItem( null, npc, 1, fancy ? "fancy shirt" : "shirt", fancy ? 0x1EFD : 0x1517, ValidateObject( shirt ) ? shirt.colour : 0, "ITEM", false );
        if( ValidateObject( replacement ))
        {
            if( ValidateObject( shirt )) shirt.Delete();
            replacement.container = npc;
            replacement.layer = 0x05;
        }
    }
    else if( button >= 30 && button <= 37 )
    {
        user.SetTempTag( "BarkeepInput", button );
        user.SetTempTag( "BarkeepInputNPC", npc.serial );
        user.SpeechInput( button );
        user.SysMessage( button == 37 ? "Enter a new name." : "Enter the new text, or type CLEAR to remove it." );
        return;
    }
    npc.Refresh();
    BarkeepGump( user, npc );
}

function onSpeechInput( user, target, speech, id )
{
    if( !ValidateObject( user ) || Number( user.GetTempTag( "BarkeepInput" )) != id ) return;
    user.SetTempTag( "BarkeepInput", null );
    target = CalcCharFromSer( Number( user.GetTempTag( "BarkeepInputNPC" ) || 0 ));
    user.SetTempTag( "BarkeepInputNPC", null );
    if( !BarkeepOwner( user, target ) || target.serial != Number( user.GetTempTag( "BarkeepManage" ))) return;
    if( id < 30 || id > 37 ) return;
    var value = String( speech || "" ).trim();
    if( id == 37 )
    {
        if( value && value.length <= 30 ) target.name = value;
    }
    else
    {
        var slot = Math.floor( (id - 30) / 2 );
        var tag = id == 36 ? "BarkeepTip" : ( id % 2 == 0 ? "BarkeepKeyword" : "BarkeepRumor" ) + slot;
        if( value.toLowerCase() == "clear" ) target.SetTag( tag, null );
        else if( value )
        {
            if( (id == 36 || id % 2 == 1) && !TriggerEvent( 8035, "onMessageBoardContent", user, "", value, "barkeep rumor" )) return;
            target.SetTag( tag, value.slice( 0, id != 36 && id % 2 == 0 ? 30 : 130 ));
        }
    }
    target.Refresh();
    BarkeepGump( user, target );
}

function onBuy( socket, npc )
{
    return BarkeepAvailable( socket.currentChar, npc ) && !npc.GetTag( "BarkeepNoShop" );
}

function onBuyFromVendor( socket, npc, item, amount )
{
    return amount > 0 && onBuy( socket, npc );
}

function onSell( socket, npc )
{
    return false;
}
