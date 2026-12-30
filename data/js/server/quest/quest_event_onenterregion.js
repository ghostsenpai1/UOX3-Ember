/// <reference path="../../../definitions.d.ts" />
// @ts-check

function onEnterRegion( pEntering, regionEntered )
{
	var pSock = pEntering.socket;
	if( pSock == null )
	{
		return;
	}

	TriggerEvent( 5800, "RacePlayerReachedRegion", pEntering, regionEntered );
	RefreshClassicRegionObjectives( pEntering, regionEntered );

	var activeQuests = TriggerEvent( 5800, "ReadQuestProgress", pEntering );

	if( !activeQuests || activeQuests.length == 0 )
	{
		return;
	}

	for( var i = 0; i < activeQuests.length; i++ )
	{
		var questEntry = activeQuests[i];

		if( questEntry.serial != pEntering.serial )
		{
			continue;
		}

		var quest = TriggerEvent( 5801, "QuestList", questEntry.questID );
		if( !quest )
		{
			continue;
		}

		if( quest.type == "skillgain" )
		{
			if( quest.trainingarea ) 
			{
				pSock.SysMessage( quest.ontrainingarea );
			}
			return;
		}
	}
}

// Only the active stage's configured regions count. The dwell timer is
// deliberately transient: logging out or leaving a region restarts the wait.
function RefreshClassicRegionObjectives( player, enteredRegion = null )
{
	if( !ValidateObject( player )) return;
	player.KillJSTimer( 1, 5812 );
	player.SetTempTag( "ClassicRegionDwell", null );
	if( !player.socket || player.dead || !player.GetTempTag( "ClassicQuestActiveID" ) || !TriggerEvent( 5801, "ClassicQuestEraEnabled" ))
		return;
	const region = enteredRegion || player.region;
	if( !region )
		return;
	const regionID = String( region.id );
	TriggerEvent( 5800, "ClassicQuestEvent", player, "region", regionID, 1, regionID );
	if( !player.GetTempTag( "ClassicRegionDwell" ))
		ScheduleClassicRegionDwell( player, regionID );
}

function ScheduleClassicRegionDwell( player, regionID )
{
	const entries = TriggerEvent( 5800, "ReadQuestProgress", player ) || [];
	for( const entry of entries )
	{
		if( entry.serial != player.serial || entry.completed )
			continue;
		const root = TriggerEvent( 5801, "QuestList", entry.questID );
		const stage = TriggerEvent( 5800, "QuestStageDefinition", root, entry );
		if( !stage || !stage.classicQuest )
			continue;
		const seen = entry.classicEventSeen || {};
		const counts = entry.classicEventCounts || {};
		const target = ( stage.targetEvents || [] ).find( row => row.kind == "regionDwell" && row.distinct &&
			Number.isFinite( row.seconds ) && row.seconds > 0 && row.seconds <= 3600 &&
			( counts[row.id] || 0 ) < row.amount && !( seen[row.id] || [] ).includes( regionID ) &&
			TriggerEvent( 5800, "ClassicEventMatches", row, "regionDwell", regionID, player ));
		if( !target )
			continue;
		player.SetTempTag( "ClassicRegionDwell", JSON.stringify({ questID: entry.questID, stage: entry.classicStage,
			id: target.id, region: regionID, world: player.worldnumber, instance: player.instanceID }));
		player.StartTimer( Math.ceil( target.seconds * 1000 ), 1, 5812 );
		return;
	}
}

function onLeaveRegion( player, region )
{
	if( !ValidateObject( player )) return;
	player.KillJSTimer( 1, 5812 );
	player.SetTempTag( "ClassicRegionDwell", null );
}

function onTimer( player, timerID )
{
	if( timerID != 1 || !ValidateObject( player ) || !player.socket || player.dead )
		return;
	const raw = player.GetTempTag( "ClassicRegionDwell" );
	player.SetTempTag( "ClassicRegionDwell", null );
	if( !raw || !player.region )
		return;
	let dwell;
	try { dwell = JSON.parse( raw ); } catch( error ) { return; }
	if( String( player.region.id ) != dwell.region || player.worldnumber != dwell.world || player.instanceID != dwell.instance )
		return;
	const entries = TriggerEvent( 5800, "ReadQuestProgress", player ) || [];
	if( !entries.some( row => row.serial == player.serial && row.questID == dwell.questID && row.classicStage == dwell.stage && !row.completed ))
		return;
	TriggerEvent( 5800, "ClassicQuestEvent", player, "regionDwell", dwell.region, 1, dwell.region, dwell.id );
	// A stage transition can have already scheduled the next region objective.
	if( !player.GetTempTag( "ClassicRegionDwell" ))
		ScheduleClassicRegionDwell( player, dwell.region );
}
