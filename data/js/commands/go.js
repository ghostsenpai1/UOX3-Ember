const locationFolder = "locations";
const worldNames = ["Felucca", "Trammel", "Ilshenar", "Malas", "Tokuno", "Ter Mur"];
const travelPageSize = 12;
let goLocations = null;
let highestGoLocationID = 0;

function CommandRegistration()
{
	RegisterCommand( "go", 4, true );
	RegisterCommand( "goplace", 4, true );
	RegisterCommand( "addgo", 10, true );
	RegisterCommand( "reloadgo", 10, true );
}

function locationKey( name )
{
	return String( name ).toLowerCase().replace( /[^a-z0-9]/g, "" );
}

function validInteger( value, min, max )
{
	return Number.isInteger( value ) && value >= min && value <= max;
}

function validLocation( loc )
{
	return loc && typeof loc.name == "string" && loc.name.trim().length > 0 &&
		validInteger( loc.x, 0, 32767 ) && validInteger( loc.y, 0, 32767 ) &&
		validInteger( loc.z, -128, 127 ) && validInteger( loc.world, 0, 5 ) &&
		validInteger( loc.instance, 0, 65535 ) &&
		Array.isArray( loc.aliases ) && loc.aliases.every( alias => typeof alias == "string" ) &&
		( !loc.worlds || ( Array.isArray( loc.worlds ) && loc.worlds.includes( loc.world ) &&
			loc.worlds.every( world => validInteger( world, 0, 5 ))));
}

function readLocationFile( name, optional )
{
	const file = new UOXCFile();
	let opened = false;
	let text = "";
	try
	{
		file.Open( name, "r", locationFolder, true );
		if( file.Length() < 0 )
		{
			if( optional ) return "";
			throw new Error( "Cannot open " + name );
		}
		opened = true;
		while( !file.EOF() )
		{
			const line = file.ReadUntil( "\n" );
			if( line != null ) text += line + ( optional ? "\n" : "" );
		}
		return text.replace( /^\uFEFF/, "" ).replace( /\u00FF/g, "" ).replace( /\u00A0/g, " " ).trim();
	}
	finally
	{
		if( opened ) file.Close();
		file.Free();
	}
}

function LoadGoLocations( force = false )
{
	if( goLocations && !force ) return goLocations;
	try
	{
		const locations = JSON.parse( readLocationFile( "locations.json", false ));
		if( !locations || typeof locations != "object" || Array.isArray( locations ) || !Object.keys( locations ).length )
			throw new Error( "Missing location table" );

		for( const [id, loc] of Object.entries( locations ))
		{
			if( !validInteger( Number( id ), 1, 65535 ) || String( Number( id )) != id || !validLocation( loc ))
				throw new Error( "Invalid location " + id );
		}

		// Keep IDs reserved even after deletion so existing numeric references are never reused.
		const knownIDs = new Set( Object.keys( locations ).map( Number ));
		// Apply additions and removals in journal order, without changing the shipped table.
		for( const line of readLocationFile( "custom_locations.jsonl", true ).split( /\r?\n/ ))
		{
			if( !line.trim() ) continue;
			try
			{
				const record = JSON.parse( line );
				if( !record || !validInteger( record.id, 1, 65535 )) throw new Error( "Invalid custom location ID" );
				if( record.removed === true )
				{
					knownIDs.add( record.id );
					delete locations[record.id];
					continue;
				}
				if( knownIDs.has( record.id ) || !validLocation( record.location ))
					throw new Error( "Invalid or duplicate custom location ID" );
				knownIDs.add( record.id );
				locations[record.id] = record.location;
			}
			catch( error ) { Console.Warning( "Go locations: " + error.message ); }
		}
		highestGoLocationID = Math.max( 0, ...knownIDs );
		goLocations = locations;
		return goLocations;
	}
	catch( error )
	{
		Console.Error( "Go locations: " + error.message );
		return null;
	}
}

function FindGoLocation( name, world = -1, currentWorld = -1 )
{
	const locations = LoadGoLocations();
	if( !locations ) return null;
	const key = locationKey( name );
	if( !key ) return null;
	const entries = Object.entries( locations );
	// Explicit IDs and legacy aliases take precedence over display names.
	let matches = /^\d+$/.test( String( name )) ? entries.filter( ([id]) => Number( id ) == Number( name )) :
		entries.filter( ([id, loc]) => loc.aliases.some( alias => locationKey( alias ) == key ));
	if( !matches.length ) matches = entries.filter( ([id, loc]) => locationKey( loc.name ) == key );
	if( world >= 0 ) matches = matches.filter( ([id, loc]) => ( loc.worlds || [loc.world] ).includes( world ));
	if( matches.length > 1 )
	{
		const local = matches.filter( ([id, loc]) => ( loc.worlds || [loc.world] ).includes( currentWorld ));
		if( local.length == 1 ) matches = local;
	}
	if( matches.length != 1 ) return null;
	const [id, loc] = matches[0];
	const targetWorld = world >= 0 ? world : ( loc.worlds || [loc.world] ).includes( currentWorld ) ? currentWorld : loc.world;
	return { id: Number( id ), name: loc.name, x: loc.x, y: loc.y, z: loc.z, world: targetWorld, instance: loc.instance };
}

// Keep the engine's numeric SetLocation/Gate API backed by the same JavaScript table.
function GoPlaceCoordinates( id )
{
	const loc = FindGoLocation( id );
	return loc ? [loc.x, loc.y, loc.z, loc.world, loc.instance].join( "," ) : "";
}

function TravelToLocation( socket, loc )
{
	if( !loc )
	{
		socket.SysMessage( "Location not found. Use 'go to browse destinations." );
		return;
	}
	try { socket.currentChar.SetLocation( loc.x, loc.y, loc.z, loc.world, loc.instance ); }
	catch( error ) { socket.SysMessage( "Unable to travel to that location or facet." ); }
}

function command_GOPLACE( socket, cmdString )
{
	const parts = ( cmdString || "" ).trim().split( /[\s,]+/ );
	const world = parts.length > 1 ? Number( parts[1] ) : -1;
	if( !/^\d+$/.test( parts[0] ) || !validInteger( world, -1, 5 ))
	{
		socket.SysMessage( "Usage: 'goplace <location ID> [world]" );
		return;
	}
	TravelToLocation( socket, FindGoLocation( parts[0], world, socket.currentChar.worldnumber ));
}

function command_GO( socket, cmdString )
{
	const player = socket.currentChar;
	if( !ValidateObject( player )) return;
	const input = ( cmdString || "" ).trim();
	if( !input ) { ShowGoMenu( socket ); return; }
	const parts = input.split( /\s+/ );
	const command = parts[0].toLowerCase();
	if( command == "list" ) { ShowGoMenu( socket, parts.slice( 1 ).join( " " )); return; }
	if( command == "place" ) { command_GOPLACE( socket, parts.slice( 1 ).join( " " )); return; }
	if( command == "char" )
	{
		let target = null;
		if( parts.length == 5 ) target = CalcCharFromSer( ...parts.slice( 1 ).map( value => parseInt( value )) );
		else if( parts.length == 2 && /^0x/i.test( parts[1] )) target = CalcCharFromSer( parseInt( parts[1] ));
		else if( parts.length == 2 && /^\d+$/.test( parts[1] ))
		{
			const targetSocket = GetSocketFromIndex( Number( parts[1] ));
			if( targetSocket ) target = targetSocket.currentChar;
		}
		if( !ValidateObject( target )) socket.SysMessage( GetDictionaryEntry( 1110, socket.language ));
		else if( target.commandLevel > player.commandLevel ) socket.SysMessage( GetDictionaryEntry( 19, socket.language ));
		else player.SetLocation( target );
		return;
	}
	if( parts.length >= 3 && /^-?\d+$/.test( parts[0] ))
	{
		const [x, y, z, world = player.worldnumber, instance = player.instanceID] = parts.map( Number );
		if( parts.length <= 5 && validInteger( x, 0, 32767 ) && validInteger( y, 0, 32767 ) &&
			validInteger( z, -128, 127 ) && validInteger( world, 0, 5 ) && validInteger( instance, 0, 65535 ))
			player.SetLocation( x, y, z, world, instance );
		else socket.SysMessage( "Usage: 'go <x> <y> <z> [world] [instance]" );
		return;
	}
	let loc = FindGoLocation( input, -1, player.worldnumber );
	if( !loc )
	{
		for( let world = 0; world < worldNames.length; world++ )
		{
			const prefix = worldNames[world].toLowerCase() + " ";
			if( input.toLowerCase().startsWith( prefix ))
			{
				const name = input.slice( prefix.length );
				loc = FindGoLocation( name, world, player.worldnumber );
				if( !loc ) { ShowGoMenu( socket, name, world ); return; }
				break;
			}
		}
	}
	if( loc ) TravelToLocation( socket, loc );
	else ShowGoMenu( socket, input );
}

function command_RELOADGO( socket )
{
	if( socket.currentChar.commandLevel < 10 ) return;
	socket.SysMessage( LoadGoLocations( true ) ? "Go locations reloaded." : "Unable to reload go locations. Check the server console." );
}

function AppendGoLocationRecord( record )
{
	const file = new UOXCFile();
	let opened = false;
	try
	{
		file.Open( "custom_locations.jsonl", "a", locationFolder, true );
		if( file.Length() < 0 ) throw new Error( "Cannot open custom location file" );
		opened = true;
		file.Write( "\n" + JSON.stringify( record ) + "\n" );
		return true;
	}
	catch( error ) { Console.Error( "Go locations: " + error.message ); return false; }
	finally { if( opened ) file.Close(); file.Free(); }
}

function command_ADDGO( socket, cmdString )
{
	const player = socket.currentChar;
	if( !ValidateObject( player ) || player.commandLevel < 10 ) return;
	const name = ( cmdString || "" ).trim();
	const key = locationKey( name );
	if( !/^[a-zA-Z][a-zA-Z0-9 _'().&-]{0,63}$/.test( name ) || ["list", "place", "char"].includes( key ))
	{
		socket.SysMessage( "Usage: 'addgo <name> (1-64 characters, starting with a letter)." );
		return;
	}
	const locations = LoadGoLocations( true );
	if( !locations ) return;
	if( Object.values( locations ).some( loc => locationKey( loc.name ) == key || loc.aliases.some( alias => locationKey( alias ) == key )))
	{
		socket.SysMessage( "A location with that name or alias already exists." );
		return;
	}
	const id = highestGoLocationID + 1;
	const loc = { name, x: player.x, y: player.y, z: player.z, world: player.worldnumber,
		instance: player.instanceID, aliases: [], category: "Custom" };
	if( !validInteger( id, 1, 65535 ) || !validLocation( loc ))
	{
		socket.SysMessage( "Unable to save this location." );
		return;
	}
	const updated = AppendGoLocationRecord( { id, location: loc } ) ? LoadGoLocations( true ) : null;
	if( updated && updated[id] && updated[id].name == name )
		socket.SysMessage( "Saved go location " + name + " (#" + id + ")." );
	else socket.SysMessage( "Could not save the location. Check the server console." );
}

function ShowGoRemoveConfirmation( socket, state, id )
{
	const player = socket.currentChar;
	if( !ValidateObject( player ) || player.commandLevel < 10 ) return;
	const locations = LoadGoLocations();
	const loc = locations && locations[id];
	if( !loc ) { socket.SysMessage( "Location no longer exists." ); ShowGoMenu( socket, state.filter, state.world, state.page ); return; }
	state.removeID = Number( id );
	state.removeName = loc.name;
	player.SetTempTag( "GoMenuState", JSON.stringify( state ));
	const gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 520, 180, 5054 );
	gump.AddText( 20, 14, 0, "Remove Go Location?" );
	gump.AddText( 20, 44, 0, "#" + id + " - " + ( loc.name.length > 50 ? loc.name.slice( 0, 47 ) + "..." : loc.name ));
	gump.AddText( 20, 68, 0, "Facets: " + ( loc.worlds || [loc.world] ).map( world => worldNames[world] ).join( ", " ));
	gump.AddText( 20, 96, 0, "Removes this entry from all listed facets and named/ID lookups." );
	gump.AddText( 20, 116, 0, "Scripts using this location ID may stop working." );
	gump.AddButton( 20, 146, 4005, 4006, 1, 0, 6 );
	gump.AddText( 53, 146, 0, "Confirm removal" );
	gump.AddButton( 350, 146, 4017, 4018, 1, 0, 7 );
	gump.AddText( 383, 146, 0, "Cancel" );
	gump.Send( socket );
	gump.Free();
}

function RemoveGoLocation( socket, id, name )
{
	const player = socket.currentChar;
	if( !ValidateObject( player ) || player.commandLevel < 10 || !validInteger( id, 1, 65535 )) return;
	const locations = LoadGoLocations( true );
	if( !locations || !locations[id] || locations[id].name != name )
	{
		socket.SysMessage( "Location changed or no longer exists. Nothing was removed." );
		return;
	}
	const updated = AppendGoLocationRecord( { id, removed: true } ) ? LoadGoLocations( true ) : null;
	if( updated && !Object.hasOwn( updated, id )) socket.SysMessage( "Removed go location " + name + " (#" + id + ")." );
	else socket.SysMessage( "Could not remove the location. Check the server console." );
}

function ShowGoMenu( socket, filter = "", world = -1, page = 0 )
{
	filter = String( filter || "" ).trim();
	const player = socket.currentChar;
	if( !ValidateObject( player ) || player.commandLevel < 4 ) return;
	const locations = LoadGoLocations();
	if( !locations ) { socket.SysMessage( "Go locations could not be loaded." ); return; }
	const key = locationKey( filter );
	const rows = Object.entries( locations ).filter( ([id, loc]) =>
		( world < 0 || ( loc.worlds || [loc.world] ).includes( world )) &&
		( !key || [id, loc.name, loc.category || "", ...loc.aliases].some( value => locationKey( value ).includes( key ))));
	rows.sort( ( a, b ) => a[1].name.localeCompare( b[1].name ) || Number( a[0] ) - Number( b[0] ));
	const pageCount = Math.max( 1, Math.ceil( rows.length / travelPageSize ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	const slice = rows.slice( page * travelPageSize, ( page + 1 ) * travelPageSize );
	player.SetTempTag( "GoMenuState", JSON.stringify( { filter, world, page, ids: slice.map( ([id]) => id ) } ));

	const gump = new Gump();
	let textIndex = 0;
	const addText = ( x, y, hue, text ) => { gump.AddText( x, y, hue, text ); textIndex++; };
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 650, 452, 5054 );
	addText( 20, 12, 0, "Go Locations" );
	addText( 520, 12, 0, ( page + 1 ) + " / " + pageCount );
	gump.AddBackground( 20, 37, 385, 28, 2620 );
	gump.AddButton( 415, 41, 4005, 4006, 1, 0, 1 );
	addText( 448, 41, 0, "Search" );
	if( player.commandLevel >= 10 )
	{
		gump.AddButton( 520, 41, 4005, 4006, 1, 0, 5 );
		addText( 553, 41, 0, "Save here" );
		addText( 592, 108, 0, "Remove" );
	}
	for( let i = -1; i < worldNames.length; i++ )
	{
		const index = i + 1;
		const x = 20 + ( index % 4 ) * 150;
		const y = 72 + Math.floor( index / 4 ) * 24;
		gump.AddButton( x, y, world == i ? 4009 : 4008, 4010, 1, 0, 10 + index );
		addText( x + 34, y, world == i ? 63 : 0, i < 0 ? "All facets" : worldNames[i] );
	}
	for( let i = 0; i < slice.length; i++ )
	{
		const [id, loc] = slice[i];
		const y = 128 + i * 22;
		gump.AddButton( 20, y, 4005, 4007, 1, 0, 100 + i );
		addText( 53, y, 0, loc.name.length > 46 ? loc.name.slice( 0, 43 ) + "..." : loc.name );
		addText( 475, y, 0, worldNames[world >= 0 ? world : loc.world] + " #" + id );
		if( player.commandLevel >= 10 ) gump.AddButton( 608, y, 4017, 4018, 1, 0, 200 + i );
	}
	if( !slice.length ) addText( 20, 128, 0, "No matching destinations." );
	if( page > 0 ) { gump.AddButton( 20, 410, 4014, 4015, 1, 0, 2 ); addText( 53, 410, 0, "Previous" ); }
	if( page + 1 < pageCount ) { gump.AddButton( 145, 410, 4005, 4006, 1, 0, 3 ); addText( 178, 410, 0, "Next" ); }
	if( player.commandLevel >= 8 ) { gump.AddButton( 380, 410, 4014, 4015, 1, 0, 4 ); addText( 413, 410, 0, "Add menu" ); }
	// Text entries append strings without advancing the gump's automatic text ID.
	// Add the entry last, using the next string index and a visible hue.
	gump.AddTextEntryLimited( 30, 43, 365, 20, 55, 1, textIndex, filter || " ", 64 );
	gump.Send( socket );
	gump.Free();
}

function onGumpPress( socket, button, gumpData )
{
	const player = socket.currentChar;
	if( !ValidateObject( player ) || player.commandLevel < 4 ) return;
	let state;
	try { state = JSON.parse( player.GetTempTag( "GoMenuState" )); }
	catch( error ) { return; }
	if( !state ) return;
	if( state.removeID )
	{
		if( button == 6 && player.commandLevel >= 10 ) RemoveGoLocation( socket, state.removeID, state.removeName );
		if( button == 6 || button == 7 || !button ) ShowGoMenu( socket, state.filter, state.world, state.page );
		return;
	}
	if( !button ) { player.SetTempTag( "GoMenuState", null ); return; }
	if( button == 1 ) ShowGoMenu( socket, gumpData.getEdit( 0 ) || "", state.world );
	else if( button == 2 || button == 3 ) ShowGoMenu( socket, state.filter, state.world, state.page + ( button == 2 ? -1 : 1 ));
	else if( button == 4 && player.commandLevel >= 8 ) socket.SendAddMenu( 0 );
	else if( button == 5 && player.commandLevel >= 10 )
	{
		command_ADDGO( socket, gumpData.getEdit( 0 ));
		ShowGoMenu( socket );
	}
	else if( button >= 10 && button <= 16 ) ShowGoMenu( socket, state.filter, button - 11 );
	else if( player.commandLevel >= 10 && button >= 200 && button < 200 + state.ids.length )
		ShowGoRemoveConfirmation( socket, state, state.ids[button - 200] );
	else if( button >= 100 && button < 100 + state.ids.length )
	{
		TravelToLocation( socket, FindGoLocation( state.ids[button - 100], state.world, -1 ));
		player.SetTempTag( "GoMenuState", null );
	}
}
