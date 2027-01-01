const advanceGateUsedTag = "AdvanceGateUsed";
const advanceGatePresetTag = "AdvanceGateID";
let advanceGateProfiles = null;
let advanceGateLoadAttempted = false;

// Gate configurations are loaded from jsdata/advancegates/advancegates.json.
// Stats and skills accept a fixed value or a [minimum, maximum] range.
function LoadAdvanceGateProfiles()
{
	if( advanceGateLoadAttempted )
		return advanceGateProfiles;
	advanceGateLoadAttempted = true;

	const file = new UOXCFile();
	let opened = false;
	let contents = "";
	try
	{
		file.Open( "advancegates.json", "r", "advancegates", true );
		if( file.Length() < 0 )
			throw new Error( "Unable to open file" );
		opened = true;
		while( !file.EOF() )
		{
			const line = file.ReadUntil( "\n" );
			if( line != null )
				contents += line;
		}
		const profiles = JSON.parse( contents.replace( /^\uFEFF/, "" ).replace( /\u00FF/g, "" ).replace( /\u00A0/g, " " ).trim() );
		if( !profiles || typeof profiles != "object" || Array.isArray( profiles ) || !Object.keys( profiles ).length )
			throw new Error( "Missing advancement profiles" );
		for( const id of Object.keys( profiles ))
		{
			if( !validNumber( Number( id ), 1, 2147483647 ) || String( Number( id )) != id )
				throw new Error( "Invalid advancement profile ID: " + id );
		}
		advanceGateProfiles = profiles;
	}
	catch( error )
	{
		Console.Error( "Advancement gates: jsdata/advancegates/advancegates.json: " + error.message );
	}
	finally
	{
		if( opened )
			file.Close();
		file.Free();
	}
	return advanceGateProfiles;
}

function onCollide( socket, player, gate )
{
	if( !ValidateObject( player ) || player.npc || !ValidateObject( gate ))
		return;

	if( gate.type != 81 && player.GetTag( advanceGateUsedTag ))
	{
		if( socket )
			socket.SysMessage( GetDictionaryEntry( 1366, socket.language ));
		return;
	}

	const profiles = LoadAdvanceGateProfiles();
	if( !profiles )
		return;
	const presetID = gate.GetTag( advanceGatePresetTag );
	let config;
	try
	{
		if( !validNumber( presetID, 1, 2147483647 ) || !Object.hasOwn( profiles, presetID ))
			throw new Error( "Unknown advancement profile ID: " + presetID );
		config = profiles[presetID];
		validateConfig( config, player );
	}
	catch( error )
	{
		Console.Warning( "Invalid advancement gate configuration on item " + gate.serial + ": " + error.message );
		return;
	}

	// A multi-use gate bypasses the restriction, but still counts as an advancement.
	player.SetTag( advanceGateUsedTag, 1 );
	player.StaticEffect( 0x373a, 0, 15 );
	player.SoundEffect( 0x01e9, true );

	for( const [stat, value] of Object.entries( config.stats || {} ))
		player[stat] = rollValue( value );
	for( const [skill, value] of Object.entries( config.skills || {} ))
		player.baseskills[skill] = rollValue( value );

	for( const property of ["fame", "karma", "id", "colour"] )
	{
		if( Object.hasOwn( config, property ))
			player[property] = config[property];
	}
	changeLayer( player, 0x0b, config.dyeHair, config.killHair );
	changeLayer( player, 0x10, config.dyeBeard, config.killBeard );
	if( config.killPack )
		changeLayer( player, 0x15, undefined, true );

	for( const section of config.equip || [] )
	{
		const item = CreateDFNItem( socket, player, section, 1, "ITEM", false );
		if( ValidateObject( item ) && !item.SetCont( player ) && ValidateObject( player.pack ))
		{
			if( item.SetCont( player.pack ))
				item.PlaceInPack();
		}
	}
	for( const [section, amount] of config.pack || [] )
	{
		if( ValidateObject( player.pack ))
			CreateDFNItem( socket, player, section, amount, "ITEM", true );
	}
	player.Teleport();
}

function rollValue( value )
{
	return Array.isArray( value ) ? RandomNumber( value[0], value[1] ) : value;
}

function validNumber( value, min, max )
{
	return Number.isInteger( value ) && value >= min && value <= max;
}

function validRange( value, min, max )
{
	return validNumber( value, min, max ) || ( Array.isArray( value ) && value.length == 2 &&
		validNumber( value[0], min, max ) && validNumber( value[1], value[0], max ));
}

function validSection( section )
{
	return typeof section == "string" && section.trim().length > 0;
}

function validateConfig( config, player )
{
	if( !config || typeof config != "object" || Array.isArray( config ) || !Object.keys( config ).length )
		throw new Error( "Missing advancement settings" );
	const allowed = ["name", "stats", "skills", "equip", "pack", "fame", "karma", "id", "colour",
		"dyeHair", "dyeBeard", "killHair", "killBeard", "killPack"];
	for( const key of Object.keys( config ))
	{
		if( !allowed.includes( key ))
			throw new Error( "Unknown advancement setting: " + key );
	}
	for( const key of ["stats", "skills"] )
	{
		if( Object.hasOwn( config, key ) && ( !config[key] || typeof config[key] != "object" || Array.isArray( config[key] )))
			throw new Error( "Invalid " + key + " settings" );
	}
	for( const key of ["killHair", "killBeard", "killPack"] )
	{
		if( Object.hasOwn( config, key ) && typeof config[key] != "boolean" )
			throw new Error( "Invalid flag: " + key );
	}
	for( const [stat, value] of Object.entries( config.stats || {} ))
	{
		if( !["strength", "dexterity", "intelligence"].includes( stat ) || !validRange( value, 0, 32767 ))
			throw new Error( "Invalid stat: " + stat );
	}
	for( const [skill, value] of Object.entries( config.skills || {} ))
	{
		if( skill == "allskills" || typeof player.baseskills[skill] != "number" || !validRange( value, 0, 32767 ))
			throw new Error( "Invalid skill: " + skill );
	}
	for( const property of ["fame", "karma", "id", "colour", "dyeHair", "dyeBeard"] )
	{
		const signed = property == "fame" || property == "karma";
		if( Object.hasOwn( config, property ) && !validNumber( config[property], signed ? -32768 : 0, signed ? 32767 : 65535 ))
			throw new Error( "Invalid property: " + property );
	}
	if( Object.hasOwn( config, "equip" ) && ( !Array.isArray( config.equip ) || !config.equip.every( validSection )))
		throw new Error( "Invalid equipment list" );
	if( Object.hasOwn( config, "pack" ) && ( !Array.isArray( config.pack ) || !config.pack.every( entry =>
		Array.isArray( entry ) && entry.length == 2 && validSection( entry[0] ) && validNumber( entry[1], 1, 65535 ))))
		throw new Error( "Invalid backpack item list" );
}

function changeLayer( player, layer, hue, remove )
{
	if( hue === undefined && !remove )
		return;
	const item = player.FindItemLayer( layer );
	if( ValidateObject( item ))
	{
		if( remove )
			item.Delete();
		else
			item.colour = hue;
	}
}
