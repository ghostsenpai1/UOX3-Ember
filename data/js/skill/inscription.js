/// <reference path="../definitions.d.ts" />
// @ts-check
function SkillRegistration()
{
	RegisterSkill( 23, true );	// Inscription
}

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	var socket = pUser.socket;
	if( IsAosInscription() )
	{
		OpenInscription( pUser, iUsed );
		return false;
	}
	if( socket && iUsed && iUsed.isItem )
	{
		var itemOwner = GetPackOwner( iUsed, 0 );
		if( itemOwner == null || itemOwner.serial != pUser.serial )
		{
			pUser.SysMessage( GetDictionaryEntry( 6019, socket.language )); // This must be in your backpack or equipped before it can be used.
			return false;
		}
		else
		{
			socket.CustomTarget( 0, GetDictionaryEntry( 865, socket.language )); // What do you wish to place a spell on?
		}
	}
	return false;
}

/** @type { ( skillUse: BaseObject, skillUsed: number, objType: 0 | 1 ) => boolean } */
function onSkill( pUser, skillUsed, objType )
{
	var pSock = pUser.socket;
	if( IsAosInscription() )
	{
		if( !pSock ) return true;
		var pen = FindInscriptionPen( pUser.pack );
		if( !ValidateObject( pen ))
		{
			if( pSock ) pSock.SysMessage( "You need a pen and ink in your backpack." );
		}
		else OpenInscription( pUser, pen );
		return true;
	}
	if( pSock )
	{
		pSock.CustomTarget( 0, GetDictionaryEntry( 865, pSock.language )); // What do you wish to place a spell on?
	}

	return true;
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( pSock, ourObj )
{
	var pUser = pSock.currentChar;
	if( IsAosInscription() ) return;
	if( ValidateObject( pUser ) && ValidateObject( ourObj ) && ourObj.isItem )
	{
		if( ourObj.id == 0x0E34 || ourObj.id == 0x0EF3 || ourObj.type == 50 )
		{
			if( ourObj.id == 0x1f14 )
			{
				pUser.SysMessage( GetDictionaryEntry( 2783, pSock.language )); // That rune is not blank.
				return;
			}

			var pPack = pUser.pack;
			if( ValidateObject( pPack ) )
			{
				if( !ValidateObject( pUser.FindItemType( 9 ))) // Do they have a spellbook?
				{
					pSock.SysMessage( GetDictionaryEntry( 921, pSock.language )); // You don't have a spellbook to scribe from!
					return;
				}

				var ownerObj = GetPackOwner( ourObj, 0 );
				if( ownerObj && pUser.serial == ownerObj.serial )
				{
					pSock.MakeMenu( 99, 23 );
				}
				else
				{
					pSock.SysMessage( GetDictionaryEntry( 778, pSock.language )); // You can't use items outside your backpack.
				}
			}
			else
			{
				pSock.SysMessage( GetDictionaryEntry( 773, pSock.language )); // Time to buy a backpack.
			}
		}
		else
		{
			pSock.SysMessage( GetDictionaryEntry( 6001, pSock.language )); // You can't make anything useful from that.
		}
	}
}


// AoS inscription uses the shared JS crafting gump; old eras retain their native menu.
const inscriptionScriptID = 815;
const inscriptionCraftIndex = 11;
const inscriptionMaterials = {
    0x0e34: "Blank scroll", 0x0f7a: "Black pearl", 0x0f7b: "Blood moss",
    0x0f84: "Garlic", 0x0f85: "Ginseng", 0x0f86: "Mandrake root",
    0x0f88: "Nightshade", 0x0f8c: "Sulfurous ash", 0x0f8d: "Spider's silk",
    0x0f78: "Bat wing", 0x0f7d: "Daemon blood", 0x0f8a: "Pig iron",
    0x0f8e: "Nox crystal", 0x0f8f: "Grave dust", 0x1f17: "Blank rune",
    0x1f4c: "Recall scroll", 0x1f60: "Gate travel scroll"
};

function IsAosInscription()
{
    return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
}

function IsInscriptionPen( item )
{
    return ValidateObject( item ) && item.isItem && ( item.id == 0x0fbf || item.id == 0x0fc0 ) &&
        ( !GetServerSetting( "ToolUseLimit" ) || item.usesLeft > 0 );
}

function FindInscriptionPen( pack )
{
    if( !ValidateObject( pack )) return null;
    for( var item = pack.FirstItem(); !pack.FinishedItems(); item = pack.NextItem() )
    {
        if( !ValidateObject( item )) continue;
        if( IsInscriptionPen( item )) return item;
        if( item.type == 1 || item.type == 8 || item.type == 87 || CheckTileFlag( item.id, 21 ))
        {
            var pen = FindInscriptionPen( item );
            if( ValidateObject( pen )) return pen;
        }
    }
    return null;
}

function InscriptionTool( pUser, tool )
{
    if( !ValidateObject( pUser ) || pUser.dead || !IsAosInscription() || !IsInscriptionPen( tool ) ||
        !pUser.InRange( tool, 3 ) || tool.movable >= 2 ) return false;
    // Require actual backpack ancestry; bank and trade containers are not valid tools.
    var pack = pUser.pack;
    if( !ValidateObject( pack )) return false;
    for( var parent = tool.container; ValidateObject( parent ) && parent.isItem; parent = parent.container )
        if( parent.serial == pack.serial ) return true;
    return false;
}

function OpenInscription( pUser, pen )
{
    var socket = pUser.socket;
    if( !socket ) return;
    if( !InscriptionTool( pUser, pen ))
    {
        socket.SysMessage( "You need a usable pen and ink in your backpack." );
        return;
    }
    socket.tempObj = pen;
    pUser.SetTempTag( "InscriptionTool", String( pen.serial ));
    pUser.SetTempTag( "CRAFT", inscriptionCraftIndex );
    pUser.SetTempTag( "InscriptionSubPage", 0 );
    PageX( socket, pUser, 1 );
}

function InscriptionRecipe( makeID )
{
    if( !( makeID >= 400 && makeID <= 463 ) && !( makeID >= 480 && makeID <= 495 ) && makeID != 475 ) return null;
    var entry = CreateEntries[makeID];
    if( !entry || !entry.skills.length || entry.skills[0][0] != 23 ) return null;
    return entry;
}

function InscriptionSpell( makeID )
{
    if( makeID >= 400 && makeID <= 463 ) return makeID - 399;
    if( makeID >= 480 && makeID <= 495 ) return makeID - 379;
    return 0;
}

function InscriptionSessionTool( pUser )
{
    if( !ValidateObject( pUser )) return null;
    var socket = pUser.socket;
    if( !socket || pUser.GetTempTag( "CRAFT" ) != inscriptionCraftIndex ) return null;
    var tool = socket.tempObj;
    if( !InscriptionTool( pUser, tool ) || String( tool.serial ) != pUser.GetTempTag( "InscriptionTool" )) return null;
    return tool;
}

function PageX( socket, pUser, page )
{
    if( !InscriptionSessionTool( pUser )) return;
    if( page != 999 && ( page < 1 || page > 10 )) page = 1;
    pUser.SetTempTag( "page", page );
    var recipes = [];
    if( page == 999 )
        recipes = String( pUser.GetTempTag( "LastTenInscription" ) || "" ).split( "," ).map( Number ).filter( function( id ) { return !!InscriptionRecipe( id ); });
    else if( page <= 8 )
        for( var n = 0; n < 8; n++ ) recipes.push( 400 + ( page - 1 ) * 8 + n );
    else if( page == 9 )
        for( var n = 480; n <= 495; n++ ) recipes.push( n );
    else recipes.push( 475 );

    var sub = Math.max( 0, Math.min( Math.ceil( recipes.length / 10 ) - 1, Number( pUser.GetTempTag( "InscriptionSubPage" )) || 0 ));
    pUser.SetTempTag( "InscriptionSubPage", sub );
    var gump = new Gump;
    TriggerEvent( 4027, "CraftingGumpMenu", gump, socket );
    gump.AddPage( 1 );
    for( var i = sub * 10; i < Math.min( recipes.length, sub * 10 + 10 ); i++ )
    {
        var makeID = recipes[i];
        var entry = InscriptionRecipe( makeID );
        if( !entry ) continue;
        var y = 60 + ( i - sub * 10 ) * 20;
        gump.AddButton( 220, y, 4005, 4007, 1, 0, makeID );
        var spell = InscriptionSpell( makeID );
        gump.AddText( 255, y, !spell || pUser.HasSpell( spell ) ? 0x480 : 0x21, entry.name );
        gump.AddButton( 480, y, 4011, 4012, 1, 0, 20000 + makeID );
    }
    if( sub > 0 ) gump.AddButton( 220, 260, 4014, 4015, 1, 0, 9001 );
    if( ( sub + 1 ) * 10 < recipes.length ) gump.AddButton( 480, 260, 4005, 4007, 1, 0, 9002 );
    socket.CloseGump( inscriptionScriptID + 0xffff, 0 );
    gump.Send( socket );
    gump.Free();
}

function ShowInscriptionDetails( socket, pUser, makeID )
{
    var entry = InscriptionRecipe( makeID );
    if( !entry ) return;
    var gump = new Gump;
    gump.AddPage( 0 );
    gump.AddBackground( 0, 0, 390, 340, 5054 );
    gump.AddText( 20, 18, 0x480, entry.name );
    gump.AddPicture( 290, 16, entry.id );
    gump.AddText( 20, 50, 0x480, "Inscription: " + ( entry.skills[0][1] / 10 ).toFixed( 1 ) );
    var spell = InscriptionSpell( makeID );
    if( spell )
    {
        gump.AddText( 20, 75, 0x480, "Mana: " + Spells[spell].mana );
        gump.AddText( 20, 95, pUser.HasSpell( spell ) ? 0x480 : 0x21, pUser.HasSpell( spell ) ? "Spell known" : "Spell not in your book" );
    }
    var chances = GetAosCraftChances( pUser, Number( makeID ));
    if( chances )
        gump.AddText( 20, 120, 0x480, "Success: " + ( chances[0] * 100 ).toFixed( 1 ) + "%   Exceptional: " + ( chances[1] * 100 ).toFixed( 1 ) + "%" );
    var resources = entry.resources;
    for( var i = 0; i < resources.length; i++ )
    {
        var res = resources[i];
        var label = inscriptionMaterials[res[2][0]] || ( "Resource 0x" + res[2][0].toString(16) );
        gump.AddText( 20, 150 + 22 * i, 0x480, res[0] + " x " + label );
    }
    gump.AddButton( 20, 300, 4014, 4015, 1, 0, 12000 );
    gump.AddText( 55, 300, 0x480, "Back" );
    gump.Send( socket );
    gump.Free();
}

function CraftInscription( socket, pUser, tool, makeID )
{
    var entry = InscriptionRecipe( makeID );
    if( !entry ) return;
    var spell = InscriptionSpell( makeID );
    if( spell && ( !Spells[spell].enabled || !pUser.HasSpell( spell )))
    {
        socket.SysMessage( "You must know that spell to inscribe it." );
        return;
    }
    var mana = spell ? Spells[spell].mana : 0;
    if( pUser.mana < mana ) { socket.SysMessage( GetDictionaryEntry( 696, socket.language )); return; }
    if( pUser.skillsused.inscription ) { socket.SysMessage( GetDictionaryEntry( 1650, socket.language )); return; }
    if( pUser.skills.inscription < entry.skills[0][1] ) { socket.SysMessage( "You lack the required inscription skill." ); return; }
    var resources = entry.resources;
    for( var i = 0; i < resources.length; i++ )
    {
        var res = resources[i], available = 0;
        for( var j = 0; j < res[2].length; j++ ) available += pUser.ResourceCount( res[2][j], res[1] );
        if( available < res[0] ) { socket.SysMessage( GetDictionaryEntry( 1651, socket.language )); return; }
    }
    // Generic MakeItem owns the skill roll, resource consumption and item creation.
    pUser.SetTempTag( "targetedSubResourceId", null );
    pUser.SetTempTag( "targetedSubResourceName", null );
    if( MakeItem( socket, pUser, makeID )) pUser.mana -= mana;
    if( GetServerSetting( "ToolUseLimit" ))
    {
        tool.usesLeft -= 1;
        if( tool.usesLeft == 0 && GetServerSetting( "ToolUseBreak" ))
        {
            tool.Delete();
            socket.SysMessage( GetDictionaryEntry( 10202, socket.language ));
        }
    }
    pUser.SetTempTag( "MakeLastInscription", makeID );
    var last = String( pUser.GetTempTag( "LastTenInscription" ) || "" ).split( "," ).filter( function( id ) { return id && Number( id ) != makeID; });
    last.unshift( String( makeID ));
    pUser.SetTempTag( "LastTenInscription", last.slice( 0, 10 ).join( "," ));
    pUser.KillJSTimer( 1, inscriptionScriptID );
    pUser.StartTimer( Math.max( 2000, entry.delay + 100 ), 1, inscriptionScriptID );
    return true;
}

function onGumpPress( socket, button )
{
    var pUser = socket.currentChar;
    var tool = InscriptionSessionTool( pUser );
    if( !ValidateObject( tool )) return;
    var page = pUser.GetTempTag( "page" ) || 1;
    if( button == 0 )
    {
        pUser.KillJSTimer( 1, inscriptionScriptID );
        pUser.SetTempTag( "CRAFT", null );
        pUser.SetTempTag( "InscriptionTool", null );
        return;
    }
    if( ( button >= 1 && button <= 10 ) || button == 11000 )
    {
        pUser.SetTempTag( "InscriptionSubPage", 0 );
        PageX( socket, pUser, button == 11000 ? 999 : button );
        return;
    }
    if( button == 9001 || button == 9002 )
    {
        pUser.SetTempTag( "InscriptionSubPage", button == 9001 ? 0 : 1 );
        PageX( socket, pUser, page );
        return;
    }
    if( button == 12000 ) { PageX( socket, pUser, page ); return; }
    if( button >= 20000 ) { ShowInscriptionDetails( socket, pUser, button - 20000 ); return; }
    if( button == 5000 ) button = Number( pUser.GetTempTag( "MakeLastInscription" ));
    if( !CraftInscription( socket, pUser, tool, button )) PageX( socket, pUser, page );
}

function onTimer( pUser, timerID )
{
    if( timerID == 1 && ValidateObject( pUser ) && InscriptionSessionTool( pUser ))
        PageX( pUser.socket, pUser, pUser.GetTempTag( "page" ) || 1 );
}
