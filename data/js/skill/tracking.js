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
	return Math.min( 60, Math.max( 1, GetServerSetting( "BASERANGE" ) + Math.floor( tracker.skills.tracking / 50 )));
}

function onSkill( tracker )
{
	if( !TrackingEra() || !ValidateObject( tracker ) || !tracker.socket ) return true;
	StopTracking( tracker );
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
		var duration = Math.max( 1, GetServerSetting( "BASETIMER" ) * tracker.skills.tracking / 1000 + 1 );
		StopTracking( tracker );
		var timerID = (( Number( tracker.GetTempTag( "AosTrackingGeneration" )) || 0 ) % 60000 ) + 1;
		tracker.SetTempTag( "AosTrackingGeneration", timerID );
		tracker.SetTempTag( "AosTrackingTarget", String( id ));
		tracker.SetTempTag( "AosTrackingUntil", ( GetCurrentClock() + Math.round( duration * 1000 )) | 0 );
		if( tracker.TrackingArrow( id, true ))
		{
			socket.SysMessage( "You begin tracking " + target.name + "." );
			tracker.StartTimer( TrackingInterval(), timerID, true );
		}
		else StopTracking( tracker );
	}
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
	if( category == 1 && ( !target.npc || !target.isAnimal ) ||
		category == 2 && ( !target.npc || target.isAnimal || target.isHuman ) ||
		category == 3 && ( !target.npc || !target.isHuman ) ||
		category == 4 && target.npc ) return false;
	if( !target.npc )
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

function onTimer( tracker, timerID )
{
	if( !ValidateObject( tracker ) || timerID != Number( tracker.GetTempTag( "AosTrackingGeneration" )) ) return;
	var id = Number( tracker.GetTempTag( "AosTrackingTarget" ));
	if( !id ) return;
	var target = CalcCharFromSer( id );
	if( !TrackingEra() || !tracker.socket || tracker.dead || !ValidTrackingTarget( tracker, target, TrackingRange( tracker ) * 2 ) ||
		(( Number( tracker.GetTempTag( "AosTrackingUntil" )) - GetCurrentClock() ) | 0 ) <= 0 ||
		!tracker.TrackingArrow( id, true ))
	{
		StopTracking( tracker );
		if( tracker.socket ) tracker.socket.SysMessage( GetDictionaryEntry( 2059, tracker.socket.language ));
		return;
	}
	tracker.StartTimer( TrackingInterval(), timerID, true );
}
