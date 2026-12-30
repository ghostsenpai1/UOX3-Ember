/// <reference path="../../../definitions.d.ts" />
// @ts-check

function onUseChecked( player, anchor )
{
	if( TriggerEvent( 5800, "UseClassicQuestPortal", player, anchor )) return false;
	const action = TriggerEvent( 5800, "PrepareClassicQuestInventoryAction", player, anchor );
	if( action == "capture" )
	{
		player.socket.CustomTarget( 0, "Select a creature to record." );
		return false;
	}
	if( action == "read" ) return false;
	// Issued quest props should never fall through to ordinary equipment,
	// scroll or container behavior, even outside the expected stage.
	if( anchor.GetTag( "ClassicQuestGrantOwner" )) return false;
	if( TriggerEvent( 5800, "UseClassicQuestEncounterAnchor", player, anchor )) return false;
	return !TriggerEvent( 5800, "UseClassicQuestWorldObject", player, anchor );
}

function onPickup( item, player, container )
{
	const owner = Number( item.GetTag( "ClassicQuestGrantOwner" )) || 0;
	return !owner || ( ValidateObject( player ) && owner == player.serial );
}

function onDrop( item, player )
{
	if( !item.GetTag( "ClassicQuestGrantOwner" )) return 1;
	if( !ValidateObject( player ) || !player.socket || player.socket.GetByte( 11 ) == 0xFF ) return 0;
	return 1;
}

function onDropItemOnItem( item, player, destination )
{
	if( !item.GetTag( "ClassicQuestGrantOwner" )) return 1;
	return ValidateObject( player ) && Number( item.GetTag( "ClassicQuestGrantOwner" )) == player.serial &&
		ValidateObject( player.pack ) && ValidateObject( destination ) && destination.serial == player.pack.serial ? 1 : 0;
}

function onEquipAttempt( player, item )
{
	return !item.GetTag( "ClassicQuestGrantOwner" );
}

function onCollide( socket, player, anchor )
{
	if( ValidateObject( anchor ) && anchor.GetTag( "QuestPortalDestination" ))
		TriggerEvent( 5800, "UseClassicQuestPortal", player, anchor );
}

function onCallback0( socket, target )
{
	if( !socket || !ValidateObject( socket.currentChar ) ) return;
	if( !socket.GetWord( 1 ) ) TriggerEvent( 5800, "CaptureClassicQuestCreature", socket.currentChar, target );
	else socket.currentChar.SetTempTag( "ClassicQuestCaptureTool", null );
}

function onTimer( player, timerID )
{
	if( timerID == 1 && ValidateObject( player ) && player.isChar && !player.npc ) TriggerEvent( 5800, "TickClassicQuestObjectDwell", player );
}

function onSpeech( words, player, item )
{
	if( TriggerEvent( 5800, "ClassicQuestObjectSpeech", player, item, words )) return 1;
	return 0;
}

function onCharDoubleClick( player, npc )
{
	if( TriggerEvent( 5800, "ClassicQuestForNPC", player, npc ))
		return TriggerEvent( 5802, "QuestNpcInterAction", player, npc );
}

function onDropItemOnNpc( player, npc, item )
{
	if( TriggerEvent( 5800, "ClassicQuestForNPC", player, npc ))
		return TriggerEvent( 5802, "onDropItemOnNpc", player, npc, item );
	return 1;
}

function onDamage( creature, attacker, damage )
{
	if( damage <= 0 || !ValidateObject( attacker )) return;
	const player = attacker.npc ? attacker.owner : attacker;
	if( ValidateObject( player ) && !player.npc && Number( creature.GetTag( "ClassicEncounterOwner" )) == player.serial )
		creature.SetTempTag( "ClassicEncounterEligible", player.serial );
}

function onDeath( creature, corpse )
{
	TriggerEvent( 5800, "ClassicQuestCorpseLoot", creature, corpse );
	return false;
}
