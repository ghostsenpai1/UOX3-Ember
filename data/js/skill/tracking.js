function SkillRegistration()
{
	RegisterSkill( 38, true );
}

function TrackingEra()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
}

function TrackingRange( tracker )
{
	const range = GetServerSetting( "BASERANGE" ) + Math.floor( tracker.skills.tracking / 50 );
	return TrackingEra() ? Math.min( 60, Math.max( 1, range )) : Math.max( 0, range );
}

function onSkill( tracker )
{
	if( !ValidateObject( tracker ) || !tracker.socket ) return true;
	StopTracking( tracker );
	ClearTrackingMenu( tracker );
	if( !TrackingEra() )
	{
		ShowClassicTrackingMenu( tracker, 0 );
		return true;
	}
	var gump = new Gump;
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 320, 200, 5054 );
	gump.AddText( 22, 18, 1152, "What would you like to track?" );
	var names = ["Animals", "Monsters", "Townspeople", "Players"];
	for( var i = 0; i < names.length; ++i )
	{
		gump.AddButton( 22, 52 + i * 30, 4005, 4007, 1, 0, i + 1 );
		gump.AddText( 58, 52 + i * 30, 1152, names[i] );
	}
	tracker.SetTempTag( "AosTrackingMenuUntil", ( GetCurrentClock() + 30000 ) | 0 );
	gump.Send( tracker.socket );
	gump.Free();
	return true;
}

function ClearTrackingMenu( tracker )
{
	for( const tag of ["AosTrackingMenuUntil", "AosTrackingResultUntil", "AosTrackingResults",
		"AosTrackingCategory", "ClassicTrackingMenu", "ClassicTrackingUntil"] )
		tracker.SetTempTag( tag, null );
}

function ShowClassicTrackingMenu( tracker, category, results = [] )
{
	const titles = ["What do you wish to track?", "Which animal do you wish to track?",
		"Which creature do you wish to track?", "Whom do you wish to track?"];
	const directions = [890, 892, 897, 895, 893, 894, 896, 891];
	const entries = category === 0 ? [[0x20D4, "Animals"], [0x20E9, "Creatures"], [0x2106, "Players"]] :
		results.map( target => {
			const direction = tracker.x === target.x && tracker.y === target.y ? 898 : directions[tracker.DirectionTo( target )] || 898;
			return [target.GetTrackingIcon(), target.name + " " + GetDictionaryEntry( direction, tracker.socket.language )];
		});
	const menuID = 0x4000 + (( Number( tracker.GetTempTag( "ClassicTrackingSequence" )) || 0 ) + 1 ) % 0x4000;
	tracker.SetTempTag( "ClassicTrackingSequence", menuID - 0x4000 );
	tracker.SetTempTag( "ClassicTrackingMenu", menuID );
	tracker.SetTempTag( "ClassicTrackingUntil", ( GetCurrentClock() + 30000 ) | 0 );
	tracker.SetTempTag( "AosTrackingCategory", category );
	tracker.SetTempTag( "AosTrackingResults", results.map( target => target.serial ).join( "," ));

	// Legacy scrolling menu packet, with byte-length labels.
	const title = titles[category];
	const labels = entries.map( entry => [entry[0], String( entry[1] ).replace( /[^\x20-\x7e]/g, "?" ).slice( 0, 250 )] );
	const size = 12 + title.length + labels.reduce( ( sum, entry ) => sum + 5 + entry[1].length, 0 );
	const packet = new Packet();
	try
	{
		packet.ReserveSize( size );
		packet.WriteByte( 0, 0x7C );
		packet.WriteShort( 1, size );
		packet.WriteLong( 3, tracker.serial );
		packet.WriteShort( 7, menuID );
		packet.WriteByte( 9, title.length + 1 );
		packet.WriteString( 10, title, title.length );
		packet.WriteByte( 10 + title.length, 0 );
		let offset = 11 + title.length;
		packet.WriteByte( offset++, labels.length );
		for( const entry of labels )
		{
			packet.WriteShort( offset, entry[0] );
			packet.WriteShort( offset + 2, 0 );
			packet.WriteByte( offset + 4, entry[1].length );
			packet.WriteString( offset + 5, entry[1], entry[1].length );
			offset += 5 + entry[1].length;
		}
		tracker.socket.Send( packet );
	}
	finally { packet.Free(); }
}

function OnClassicTrackingChoice( socket, menuID, button )
{
	const tracker = socket.currentChar;
	if( TrackingEra() || !ValidateObject( tracker ) || tracker.dead ||
		menuID !== Number( tracker.GetTempTag( "ClassicTrackingMenu" )) ||
		(( Number( tracker.GetTempTag( "ClassicTrackingUntil" )) - GetCurrentClock() ) | 0 ) <= 0 ) return;
	const category = Number( tracker.GetTempTag( "AosTrackingCategory" ));
	const raw = tracker.GetTempTag( "AosTrackingResults" );
	ClearTrackingMenu( tracker );
	if( button === 0 ) return;
	if( category === 0 )
	{
		if( button < 1 || button > 3 ) return;
		tracker.SetTempTag( "AosTrackingCategory", button );
		tracker.SetTempTag( "AosTrackingResults", "" );
		AreaCharacterFunction( "CollectTrackingTarget", tracker, TrackingRange( tracker ));
		const found = String( tracker.GetTempTag( "AosTrackingResults" ) || "" ).split( "," ).filter( Boolean );
		// Keep packet length below 65535 even with maximum length labels.
		const max = Math.min( 255, GetServerSetting( "MAXTARGETS" ));
		const results = found.slice( 0, max ).map( id => CalcCharFromSer( Number( id ))).filter( target => ValidateObject( target ));
		if( !results.length )
		{
			ClearTrackingMenu( tracker );
			socket.SysMessage( GetDictionaryEntry( 886 + button, socket.language ));
			return;
		}
		ShowClassicTrackingMenu( tracker, button, results );
	}
	else
	{
		const ids = String( raw || "" ).split( "," );
		if( button < 1 || button > ids.length || !ids[button - 1] ) return;
		const target = CalcCharFromSer( Number( ids[button - 1] ));
		if( !ValidTrackingTarget( tracker, target, TrackingRange( tracker ))) return;
		if( !tracker.CheckSkill( 38, 0, tracker.skillCaps.tracking ))
		{
			socket.SysMessage( GetDictionaryEntry( 575, socket.language ));
			return;
		}
		StartTracking( tracker, target );
	}
}

function onGumpPress( socket, button )
{
	var tracker = socket.currentChar;
	if( !TrackingEra() || !ValidateObject( tracker ) || tracker.dead || button == 0 ) return;
	if( button >= 1 && button <= 4 && (( Number( tracker.GetTempTag( "AosTrackingMenuUntil" )) - GetCurrentClock() ) | 0 ) > 0 )
	{
		tracker.SetTempTag( "AosTrackingMenuUntil", null );
		tracker.SetTempTag( "AosTrackingCategory", button );
		tracker.SetTempTag( "AosTrackingResults", "" );
		var range = TrackingRange( tracker );
		tracker.CheckSkill( 38, 0, tracker.skillCaps.tracking );
		AreaCharacterFunction( "CollectTrackingTarget", tracker, range );
		var raw = tracker.GetTempTag( "AosTrackingResults" );
		var results = raw ? String( raw ).split( "," ).map( Number ) : [];
		var max = Math.max( 1, Math.min( 24, GetServerSetting( "MAXTARGETS" ) ));
		results.sort( function( a, b ) {
			var first = CalcCharFromSer( a ), second = CalcCharFromSer( b );
			return ( ValidateObject( first ) ? tracker.DistanceTo( first ) : 999 ) - ( ValidateObject( second ) ? tracker.DistanceTo( second ) : 999 );
		});
		results = results.slice( 0, max );
		tracker.SetTempTag( "AosTrackingResults", results.join( "," ));
		tracker.SetTempTag( "AosTrackingResultUntil", ( GetCurrentClock() + 30000 ) | 0 );
		if( !results.length ) { socket.SysMessage( "You find no tracks in this area." ); return; }
		var gump = new Gump;
		gump.AddPage( 0 );
		gump.AddBackground( 0, 0, 330, 65 + 26 * results.length, 5054 );
		gump.AddText( 20, 18, 1152, "Choose a trail to follow" );
		for( var i = 0; i < results.length; ++i )
		{
			var target = CalcCharFromSer( results[i] );
			if( !ValidateObject( target )) continue;
			gump.AddButton( 20, 45 + i * 26, 4005, 4007, 1, 0, 100 + i );
			gump.AddText( 55, 45 + i * 26, 1152, target.name );
		}
		gump.Send( socket );
		gump.Free();
	}
	else if( button >= 100 && (( Number( tracker.GetTempTag( "AosTrackingResultUntil" )) - GetCurrentClock() ) | 0 ) > 0 )
	{
		var ids = String( tracker.GetTempTag( "AosTrackingResults" ) || "" ).split( "," );
		tracker.SetTempTag( "AosTrackingResults", null );
		tracker.SetTempTag( "AosTrackingResultUntil", null );
		if( button - 100 >= ids.length ) return;
		var id = Number( ids[button - 100] );
		var target = CalcCharFromSer( id );
		if( !ValidTrackingTarget( tracker, target, TrackingRange( tracker ))) return;
		StartTracking( tracker, target );
	}
}

function StartTracking( tracker, target )
{
	const aos = TrackingEra();
	const duration = GetServerSetting( "BASETIMER" ) * tracker.skills.tracking / 1000;
	const seconds = Math.max( 1, ( aos ? duration : Math.floor( duration )) + 1 );
	StopTracking( tracker );
	const timerID = (( Number( tracker.GetTempTag( "AosTrackingGeneration" )) || 0 ) % 60000 ) + 1;
	tracker.SetTempTag( "AosTrackingGeneration", timerID );
	tracker.SetTempTag( "AosTrackingTarget", String( target.serial ));
	tracker.SetTempTag( "AosTrackingUntil", ( GetCurrentClock() + Math.round( seconds * 1000 )) | 0 );
	if( tracker.TrackingArrow( target.serial, true ))
	{
		tracker.socket.SysMessage( aos ? "You begin tracking " + target.name + "." :
			GetDictionaryEntry( 1644, tracker.socket.language ).replace( /%s/i, target.name ));
		tracker.StartTimer( Math.min( TrackingInterval(), seconds * 1000 ), timerID, true );
	}
	else StopTracking( tracker );
}

function TrackingInterval()
{
	return Math.max( 500, GetServerSetting( "MSGREDISPLAYTIME" ) * 1000 );
}

function ValidTrackingTarget( tracker, target, range )
{
	return ValidateObject( target ) && target != tracker && !target.dead && ( target.npc || target.socket ) &&
		target.commandlevel <= tracker.commandlevel && target.worldnumber == tracker.worldnumber &&
		target.instanceID == tracker.instanceID && tracker.InRange( target, range );
}

function CollectTrackingTarget( tracker, target )
{
	if( !ValidTrackingTarget( tracker, target, TrackingRange( tracker ))) return false;
	var category = Number( tracker.GetTempTag( "AosTrackingCategory" ));
	if( !TrackingEra() )
	{
		if( category === 1 && !target.isAnimal ||
			category === 2 && ( target.isAnimal || target.isHuman ) ||
			category === 3 && !target.isHuman ) return false;
	}
	else if( category == 1 && ( !target.npc || !target.isAnimal ) ||
		category == 2 && ( !target.npc || target.isAnimal || target.isHuman ) ||
		category == 3 && ( !target.npc || !target.isHuman ) ||
		category == 4 && target.npc ) return false;
	if( TrackingEra() && !target.npc )
	{
		var concealment = target.skills.hiding + target.skills.stealth;
		var detection = tracker.skills.tracking + tracker.skills.detectinghidden;
		if( concealment > 0 && RandomNumber( 1, 100 ) > Math.min( 100, 70 * detection / concealment )) return false;
	}
	var raw = tracker.GetTempTag( "AosTrackingResults" );
	tracker.SetTempTag( "AosTrackingResults", ( raw ? raw + "," : "" ) + target.serial );
	return true;
}

function StopTracking( tracker )
{
	var id = Number( tracker.GetTempTag( "AosTrackingTarget" ));
	if( id && tracker.socket ) tracker.TrackingArrow( id, false );
	tracker.SetTempTag( "AosTrackingTarget", null );
	tracker.SetTempTag( "AosTrackingUntil", null );
}

function CancelTracking( serial )
{
	const tracker = CalcCharFromSer( Number( serial ));
	if( !ValidateObject( tracker )) return;
	StopTracking( tracker );
	ClearTrackingMenu( tracker );
}

function onTimer( tracker, timerID )
{
	if( !ValidateObject( tracker ) || timerID != Number( tracker.GetTempTag( "AosTrackingGeneration" )) ) return;
	var id = Number( tracker.GetTempTag( "AosTrackingTarget" ));
	if( !id ) return;
	var target = CalcCharFromSer( id );
	const remaining = ( Number( tracker.GetTempTag( "AosTrackingUntil" )) - GetCurrentClock() ) | 0;
	if( !tracker.socket || tracker.dead || !ValidateObject( target ) ||
		( TrackingEra() && !ValidTrackingTarget( tracker, target, TrackingRange( tracker ) * 2 )) ||
		remaining <= 0 ||
		!tracker.TrackingArrow( id, true ))
	{
		StopTracking( tracker );
		if( tracker.socket && ( TrackingEra() || remaining > 0 ))
			tracker.socket.SysMessage( GetDictionaryEntry( 2059, tracker.socket.language ));
		return;
	}
	tracker.StartTimer( Math.min( TrackingInterval(), remaining ), timerID, true );
}
