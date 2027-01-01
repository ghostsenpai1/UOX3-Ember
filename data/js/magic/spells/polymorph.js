/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 56: Polymorph (script 656).
// The form catalogue uses Ember's existing body and item-art IDs.
const polymorphMenuSeconds = 60;
const polymorphCategories = ["Humans", "Animals", "Creatures"];
/** @type {Array<[string, number, number, number, string]>} */
const polymorphForms = [
	// name, body, preview art, category, first era
	["Male human", 0x190, 0x20CD, 0, "uo"],
	["Female human", 0x191, 0x20CE, 0, "uo"],
	["Black bear", 0xD3, 0x2118, 1, "uo"],
	["Bull", 0xE8, 0x20EF, 1, "uo"],
	["Cat", 0xC9, 0x211B, 1, "uo"],
	["Cow", 0xD8, 0x2103, 1, "uo"],
	["Dog", 0xD9, 0x211C, 1, "uo"],
	["Eagle", 0x05, 0x211D, 1, "uo"],
	["Horse", 0xC8, 0x2120, 1, "uo"],
	["Llama", 0xDC, 0x20F6, 1, "uo"],
	["Mountain goat", 0xD1, 0x2108, 1, "uo"],
	["Ostard", 0xDB, 0x2136, 1, "t2a"],
	["Panther", 0xD6, 0x2102, 1, "uo"],
	["Pig", 0xCB, 0x2101, 1, "uo"],
	["Walrus", 0xDD, 0x20FF, 1, "uo"],
	["Wolf", 0xE1, 0x2122, 1, "uo"],
	["Air elemental", 0x0D, 0x20ED, 2, "uo"],
	["Cyclops", 0x4B, 0x212D, 2, "t2a"],
	["Daemon", 0x09, 0x2104, 2, "uo"],
	["Earth elemental", 0x0E, 0x20D7, 2, "uo"],
	["Fire elemental", 0x0F, 0x20F3, 2, "uo"],
	["Gazer", 0x16, 0x20F4, 2, "uo"],
	["Giant spider", 0x1C, 0x20FD, 2, "uo"],
	["Headless", 0x1F, 0x210A, 2, "uo"],
	["Lich", 0x18, 0x20F8, 2, "uo"],
	["Mongbat", 0x27, 0x20F9, 2, "uo"],
	["Terathan warrior", 0x46, 0x212A, 2, "t2a"],
	["Titan", 0x4C, 0x212E, 2, "t2a"],
	["Water elemental", 0x10, 0x210B, 2, "uo"],
	["Wisp", 0x3A, 0x2100, 2, "uo"]
];

// Retain the original horizontal menu order, including the spider under Animals.
const polymorphClassicBodies = [
	[0x190, 0x191],
	[0xE8, 0x05, 0xDC, 0x1C, 0xDD, 0xCB, 0xD6, 0xD8, 0xD1, 0xD3, 0xC9, 0xD9, 0xC8, 0xE1, 0xDB],
	[0x0D, 0x0F, 0x16, 0x18, 0x27, 0x3A, 0x09, 0x0E, 0x1F, 0x10, 0x46, 0x4B, 0x4C]
];
const polymorphClassicCategoryArt = [0x2106, 0x20D4, 0x20E9];
const polymorphClassicFirstId = 0x8000;
const polymorphClassicLastId = 0xBFFF;

function UseClassicPolymorphMenu()
{
	const mode = Number( GetServerSetting( "POLYMORPHMENUMODE" ));
	if( mode === 1 ) return true;
	if( mode === 2 ) return false;
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" );
}

function CanPolymorph( caster )
{
	if( !ValidateObject( caster ) || caster.dead || !caster.socket ) return false;
	const sock = caster.socket;
	if( caster.isPolymorphed || caster.isIncognito || caster.isDisguised || caster.id == 0x00b8 || caster.id == 0x00b7 )
	{
		sock.SysMessage( GetDictionaryEntry( caster.isPolymorphed ? 1637
			: ( caster.isIncognito ? 1673 : ( caster.isDisguised ? 9233 : 1671 )), sock.language ));
		return false;
	}
	if( TriggerEvent( 7511, "IsCarryingFactionSigil", caster ))
	{
		sock.SysMessage( "You cannot polymorph while carrying a town sigil." );
		return false;
	}
	return true;
}

function ClearPolymorphMenu( caster )
{
	if( !ValidateObject( caster )) return;
	caster.SetTempTag( "PolymorphMenuUntil", null );
	caster.SetTempTag( "PolymorphMenuBase", null );
	caster.SetTempTag( "PolymorphClassicMenuId", null );
	caster.SetTempTag( "PolymorphMenuCategory", null );
	caster.SetTempTag( "PolymorphMenuPage", null );
	caster.SetTempTag( "PolymorphMenuChoices", null );
}

function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	ClearPolymorphMenu( caster );
	if( !CanPolymorph( caster )) return;
	caster.SetTempTag( "PolymorphMenuUntil", ( GetCurrentClock() + polymorphMenuSeconds * 1000 ) | 0 );
	if( UseClassicPolymorphMenu() )
		ShowClassicPolymorphMenu( caster, -1 );
	else
		ShowPolymorphMenu( caster, 1, 0 );
}

function PolymorphMenuActive( caster )
{
	return (( Number( caster.GetTempTag( "PolymorphMenuUntil" )) - GetCurrentClock() ) | 0 ) > 0 &&
		!!caster.GetTempTag( "PolymorphMenuUntil" );
}

function PolymorphFormAvailable( form )
{
	return Number.isInteger( form[1] ) && form[1] >= 0 && form[1] <= Number( GetServerSetting( "MAXBODYID" )) &&
		EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( form[4] );
}

// Send the genuine legacy horizontal 0x7C menu through Ember's JS packet API.
function SendClassicPolymorphPacket( caster, menuId, title, entries )
{
	// Legacy menu labels are byte-length ASCII strings. Keep custom labels within packet limits.
	entries = entries.map( entry => [entry[0], String( entry[1] ).replace( /[^\x20-\x7e]/g, "?" ).slice( 0, 250 )] );
	let size = 12 + title.length;
	for( const entry of entries ) size += 5 + entry[1].length;
	const packet = new Packet();
	try
	{
		packet.ReserveSize( size );
		packet.WriteByte( 0, 0x7C );
		packet.WriteShort( 1, size );
		packet.WriteLong( 3, caster.serial );
		packet.WriteShort( 7, menuId );
		packet.WriteByte( 9, title.length + 1 );
		packet.WriteString( 10, title, title.length );
		packet.WriteByte( 10 + title.length, 0 );
		let offset = 11 + title.length;
		packet.WriteByte( offset++, entries.length );
		for( const entry of entries )
		{
			packet.WriteShort( offset, entry[0] );
			packet.WriteShort( offset + 2, 0 );
			packet.WriteByte( offset + 4, entry[1].length );
			packet.WriteString( offset + 5, entry[1], entry[1].length );
			offset += 5 + entry[1].length;
		}
		caster.socket.Send( packet );
	}
	finally
	{
		packet.Free();
	}
}

function ShowClassicPolymorphMenu( caster, category )
{
	/** @type {Array<[number,string]>} */
	const entries = [];
	const choices = [];
	let title = "Polymorph-Menu";
	if( category === -1 )
	{
		for( let i = 0; i < polymorphCategories.length; i++ )
			entries.push( [polymorphClassicCategoryArt[i], polymorphCategories[i]] );
	}
	else
	{
		title = ["Humans", "Choose an animal", "Choose a creature"][category];
		const bodies = polymorphClassicBodies[category];
		if( !bodies ) return;
		for( const body of bodies )
		{
			const index = polymorphForms.findIndex( form => form[1] === body );
			if( index !== -1 && PolymorphFormAvailable( polymorphForms[index] ))
			{
				choices.push( index );
				entries.push( [polymorphForms[index][2], polymorphForms[index][0]] );
			}
		}
		// Custom forms in the shared catalogue are also available in the classic menu.
		for( let i = 0; i < polymorphForms.length; i++ )
		{
			const form = polymorphForms[i];
			if( form[3] === category && !polymorphClassicBodies.some( group => group.includes( form[1] )) && PolymorphFormAvailable( form ))
			{
				choices.push( i );
				entries.push( [form[2], form[0]] );
			}
		}
	}

	if( !entries.length )
	{
		ClearPolymorphMenu( caster );
		caster.socket.SysMessage( "No forms are available in this category." );
		return;
	}
	// The legacy protocol has a single-byte response count.
	if( entries.length > 255 ) entries.length = choices.length = 255;

	// Display-specific menu IDs distinguish a stale response from the current selection.
	const previousId = Number( caster.GetTempTag( "PolymorphClassicSequence" ));
	const menuId = previousId >= polymorphClassicFirstId && previousId < polymorphClassicLastId
		? previousId + 1 : ( previousId === polymorphClassicLastId ? polymorphClassicFirstId : RandomNumber( polymorphClassicFirstId, polymorphClassicLastId ));
	caster.SetTempTag( "PolymorphClassicSequence", menuId );
	caster.SetTempTag( "PolymorphClassicMenuId", menuId );
	caster.SetTempTag( "PolymorphMenuCategory", category );
	caster.SetTempTag( "PolymorphMenuChoices", JSON.stringify( choices ));
	SendClassicPolymorphPacket( caster, menuId, title, entries );
}

// Called by script 0's scrolling-menu event. Button indices are one-based.
function OnClassicPolymorphChoice( socket, menuId, button )
{
	const caster = socket.currentChar;
	if( !ValidateObject( caster ) || menuId !== Number( caster.GetTempTag( "PolymorphClassicMenuId" ))) return;
	if( ( socket.GetDWord( 1 ) >>> 0 ) !== ( caster.serial >>> 0 )) return;
	if( button === 0 || !PolymorphMenuActive( caster ) || !UseClassicPolymorphMenu() ||
		!Spells[56].enabled || caster.isCasting || !CanPolymorph( caster ))
	{
		ClearPolymorphMenu( caster );
		return;
	}
	const category = Number( caster.GetTempTag( "PolymorphMenuCategory" ));
	if( category === -1 )
	{
		if( button >= 1 && button <= polymorphCategories.length )
			ShowClassicPolymorphMenu( caster, button - 1 );
		else
			ClearPolymorphMenu( caster );
		return;
	}
	const choices = JSON.parse( String( caster.GetTempTag( "PolymorphMenuChoices" ) || "[]" ));
	const form = polymorphForms[choices[button - 1]];
	ApplyPolymorphForm( caster, form );
}

function ShowPolymorphMenu( caster, category, page )
{
	const pageSize = 6;
	const rows = pageSize / 2;
	const choices = polymorphForms.map( ( form, index ) => index )
		.filter( index => polymorphForms[index][3] === category && PolymorphFormAvailable( polymorphForms[index] ));
	const pageCount = Math.max( 1, Math.ceil( choices.length / pageSize ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	const visible = choices.slice( page * pageSize, ( page + 1 ) * pageSize );

	// Fresh reply IDs on every page: only the currently displayed forms are selectable.
	const base = RandomNumber( 1, 1000000 ) * 100;
	caster.SetTempTag( "PolymorphMenuBase", base );
	caster.SetTempTag( "PolymorphMenuCategory", category );
	caster.SetTempTag( "PolymorphMenuPage", page );
	caster.SetTempTag( "PolymorphMenuChoices", JSON.stringify( visible ));
	const footer = 100 + rows * 88;
	const gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 520, footer + 60, 5054 );
	gump.AddText( 24, 17, 1152, "Polymorph" );
	gump.AddText( 24, 39, 1152, "Choose your temporary form" );

	for( let i = 0; i < polymorphCategories.length; i++ )
	{
		const x = 24 + i * 160;
		if( i !== category ) gump.AddButton( x, 69, 4005, 4007, 1, 0, base + i + 1 );
		gump.AddText( x + 34, 69, i === category ? 0x0481 : 1152, polymorphCategories[i] );
	}

	for( let i = 0; i < visible.length; i++ )
	{
		const form = polymorphForms[visible[i]];
		const x = 24 + ( i % 2 ) * 244;
		const y = 102 + Math.floor( i / 2 ) * 88;
		gump.AddPicture( x + 38, y, form[2] );
		gump.AddButton( x, y + 24, 4005, 4007, 1, 0, base + 10 + i );
		gump.AddText( x + 112, y + 24, 1152, form[0] );
	}

	gump.AddButton( 24, footer + 18, 4017, 4018, 1, 0, base + 6 );
	gump.AddText( 58, footer + 18, 1152, "Cancel" );
	if( page > 0 ) gump.AddButton( 190, footer + 18, 4014, 4016, 1, 0, base + 4 );
	gump.AddText( 225, footer + 18, 1152, ( page + 1 ) + " / " + pageCount );
	if( page + 1 < pageCount ) gump.AddButton( 290, footer + 18, 4005, 4007, 1, 0, base + 5 );

	gump.Send( caster.socket );
	gump.Free();
}

function onGumpPress( socket, button )
{
	const caster = socket.currentChar;
	if( !ValidateObject( caster ) || caster.GetTempTag( "PolymorphClassicMenuId" )) return;
	if( button === 0 || !PolymorphMenuActive( caster ) || UseClassicPolymorphMenu() )
	{
		ClearPolymorphMenu( caster );
		return;
	}
	const base = Number( caster.GetTempTag( "PolymorphMenuBase" ));
	const action = button - base;
	if( !base || action < 1 || action >= 100 ) return;
	if( action === 6 || !Spells[56].enabled || caster.isCasting || !CanPolymorph( caster ))
	{
		ClearPolymorphMenu( caster );
		return;
	}
	const category = Number( caster.GetTempTag( "PolymorphMenuCategory" ));
	const page = Number( caster.GetTempTag( "PolymorphMenuPage" ));
	if( action >= 1 && action <= 3 )
	{
		ShowPolymorphMenu( caster, action - 1, 0 );
		return;
	}
	if( action === 4 || action === 5 )
	{
		ShowPolymorphMenu( caster, category, Math.max( 0, page + ( action === 5 ? 1 : -1 )));
		return;
	}

	const visible = JSON.parse( String( caster.GetTempTag( "PolymorphMenuChoices" ) || "[]" ));
	const form = polymorphForms[visible[action - 10]];
	ApplyPolymorphForm( caster, form && form[3] === category ? form : null );
}

function ApplyPolymorphForm( caster, form )
{
	// Consume the successful cast before applying anything; duplicate replies cannot reuse it.
	ClearPolymorphMenu( caster );
	if( !form || !PolymorphFormAvailable( form )) return;

	caster.orgID = caster.id;
	caster.SoundEffect( 0x020F, true );
	// Native effect 18 preserves POLYDURATION, dismount/flying handling, criminal timer and body restoration.
	DoTempEffect( 0, caster, caster, 18, form[1] >> 8, form[1] & 0xff, 0 );
	caster.isPolymorphed = true;
}
