// Ember original remains-surgery encounter. Authoritative data is stored on
// the corpse; no loose puzzle items or permanent character freezes are needed.
var mutationMinimumEra = "ml";
var mutationEnabled = true; // Set false to disable even on newer-era shards.
var mutationLifetimeSeconds = 180;
var mutationOperationSeconds = 90;
var mutationInstabilityLimit = 6;
var mutationChannelNames = [ "Amber gland", "Violet vent", "Jade vessel" ];

function MutationEnabled()
{
	return mutationEnabled && EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( mutationMinimumEra );
}

function MutationNow()
{
	return Math.floor( Date.now() / 1000 );
}

function PrepareRemains( pDead, corpse )
{
	if( !MutationEnabled() || !ValidateObject( pDead ) || !pDead.npc ||
		!ValidateObject( corpse ) || !corpse.corpse || corpse.GetTag( "emberMutationOwner" ))
		return;
	var owner = Number( pDead.GetTempTag( "emberMutationHarvester" ));
	if( !owner || !ValidateObject( CalcCharFromSer( owner )))
		return;
	corpse.SetTag( "emberMutationOwner", String( owner ));
	corpse.SetTag( "emberMutationExpiry", MutationNow() + mutationLifetimeSeconds );
}

function MutationHasTool( player, firstID, secondID )
{
	return player.ResourceCount( firstID, -1 ) > 0 || player.ResourceCount( secondID, -1 ) > 0;
}

function CheckRemains( player, corpse )
{
	if( !ValidateObject( player ) || !player.socket || player.dead || player.npc )
		return false;
	var socket = player.socket;
	if( !MutationEnabled() || !ValidateObject( corpse ) || !corpse.isItem || !corpse.corpse ||
		ValidateObject( corpse.container ) || corpse.GetTag( "devoured" ))
	{
		socket.SysMessage( "These remains cannot be operated on." );
		return false;
	}
	if( Number( corpse.GetTag( "emberMutationOwner" )) != player.serial )
	{
		socket.SysMessage( "Only the hunter who delivered the final blow may harvest these remains." );
		return false;
	}
	if( player.worldnumber != corpse.worldnumber || player.instanceID != corpse.instanceID ||
		Math.abs( player.z - corpse.z ) > 10 || !player.InRange( corpse, 2 ) || !player.CanSee( corpse ))
	{
		socket.SysMessage( "You must stand beside the remains to operate." );
		return false;
	}
	var state = Number( corpse.GetTag( "emberMutationState" )) || 0;
	if( state >= 2 )
	{
		socket.SysMessage( "The mutation tissue is no longer viable." );
		return false;
	}
	if( MutationNow() >= Number( corpse.GetTag( "emberMutationExpiry" )) )
	{
		corpse.SetTag( "emberMutationState", 3 );
		socket.SysMessage( "The remaining tissue has decayed beyond recovery." );
		return false;
	}
	return true;
}

function OpenSurgery( player, corpse, scissors )
{
	if( !CheckRemains( player, corpse ))
		return;
	var toolOwner = ValidateObject( scissors ) ? GetPackOwner( scissors, 0 ) : null;
	if( !ValidateObject( toolOwner ) || toolOwner.serial != player.serial ||
		( scissors.id != 0x0F9E && scissors.id != 0x0F9F ))
	{
		player.socket.SysMessage( "You must use scissors from your own backpack." );
		return;
	}
	if( !Number( corpse.GetTag( "emberMutationState" )))
	{
		// A shuffled pressure permutation gives each corpse a distinct puzzle.
		var pressure = [ 1, 2, 3 ];
		for( var i = 2; i > 0; i-- )
		{
			var j = RandomNumber( 0, i );
			var hold = pressure[i];
			pressure[i] = pressure[j];
			pressure[j] = hold;
		}
		for( var k = 0; k < 3; k++ )
			corpse.SetTag( "emberMutationPressure" + k, pressure[k] );
		corpse.SetTag( "emberMutationExpiry", Math.min( Number( corpse.GetTag( "emberMutationExpiry" )), MutationNow() + mutationOperationSeconds ));
		corpse.SetTag( "emberMutationState", 1 );
		corpse.SetTag( "emberMutationProgress", 0 );
		corpse.SetTag( "emberMutationBleeding", 0 );
		corpse.SetTag( "emberMutationInstability", 0 );
	}
	ShowSurgery( player, corpse );
}

function ShowSurgery( player, corpse )
{
	// Bind each reply to the latest window, including after reopening or
	// switching corpses. Button 0 simply closes without altering the puzzle.
	var token = RandomNumber( 1, 1000000 );
	player.SetTempTag( "emberMutationCorpse", String( corpse.serial ));
	player.SetTempTag( "emberMutationToken", token );
	var progress = Number( corpse.GetTag( "emberMutationProgress" )) || 0;
	var bleeding = Number( corpse.GetTag( "emberMutationBleeding" )) || 0;
	var instability = Number( corpse.GetTag( "emberMutationInstability" )) || 0;
	var g = new Gump;
	g.AddPage( 0 );
	g.AddBackground( 0, 0, 420, 335, 2600 );
	g.AddHTMLGump( 25, 18, 370, 25, 0, 0, "<CENTER>Mutation Resonance Surgery</CENTER>" );
	g.AddHTMLGump( 30, 48, 360, 55, 0, 0, "Isolate the channels from lowest to highest pressure. Dress every incision before continuing." );
	g.AddText( 32, 97, 0, "Instability: " + instability + "/" + mutationInstabilityLimit + "   |   Time: " + Math.max( 0, Number( corpse.GetTag( "emberMutationExpiry" )) - MutationNow() ) + "s" );
	for( var i = 0; i < 3; i++ )
	{
		var pressure = Number( corpse.GetTag( "emberMutationPressure" + i ));
		var y = 130 + i * 32;
		if( pressure > progress )
			g.AddButton( 35, y, 4005, 4007, 1, 0, token * 10 + i + 1 );
		g.AddText( 75, y, 0, mutationChannelNames[i] + " - pressure " + pressure + ( pressure <= progress ? " (isolated)" : "" ));
	}
	if( bleeding )
		g.AddButton( 35, 235, 4005, 4007, 1, 0, token * 10 + 4 );
	g.AddText( 75, 235, 0, bleeding ? "Dress incision (1 bandage)" : "No active bleeding" );
	if( progress == 3 && !bleeding )
		g.AddButton( 35, 275, 4005, 4007, 1, 0, token * 10 + 5 );
	g.AddText( 75, 275, 0, "Extract resonator (dagger)" );
	g.Send( player.socket );
	g.Free();
}

function onGumpPress( socket, button, gumpData )
{
	if( !socket || !ValidateObject( socket.currentChar ))
		return;
	var player = socket.currentChar;
	var token = Number( player.GetTempTag( "emberMutationToken" ));
	if( !button || !token || Math.floor( button / 10 ) != token )
		return;
	player.SetTempTag( "emberMutationToken", null );
	var serial = Number( player.GetTempTag( "emberMutationCorpse" ));
	player.SetTempTag( "emberMutationCorpse", null );
	if( !serial )
		return;
	var corpse = CalcItemFromSer( serial );
	if( !CheckRemains( player, corpse ) || Number( corpse.GetTag( "emberMutationState" )) != 1 )
		return;
	var action = button % 10;
	var progress = Number( corpse.GetTag( "emberMutationProgress" )) || 0;
	var bleeding = Number( corpse.GetTag( "emberMutationBleeding" )) || 0;
	var instability = Number( corpse.GetTag( "emberMutationInstability" )) || 0;
	if( action >= 1 && action <= 3 )
	{
		var pressure = Number( corpse.GetTag( "emberMutationPressure" + ( action - 1 )));
		if( !MutationHasTool( player, 0x0F9E, 0x0F9F ))
			socket.SysMessage( "You need scissors in your backpack." );
		else if( pressure <= progress )
			socket.SysMessage( "That channel is already isolated." );
		else if( bleeding || pressure != progress + 1 )
		{
			instability += 2;
			corpse.SetTag( "emberMutationInstability", instability );
			corpse.SetTag( "emberMutationBleeding", 1 );
			socket.SysMessage( "The tissue flares with instability! Dress the incision and reassess." );
		}
		else
		{
			corpse.SetTag( "emberMutationProgress", progress + 1 );
			corpse.SetTag( "emberMutationBleeding", 1 );
			socket.SysMessage( "The channel is isolated. Dress the incision before continuing." );
		}
	}
	else if( action == 4 && bleeding )
	{
		if( player.UseResource( 1, 0x0E21, -1 ) == 1 )
		{
			corpse.SetTag( "emberMutationBleeding", 0 );
			socket.SysMessage( "The incision is dressed." );
		}
		else
			socket.SysMessage( "You need a bandage to dress the incision." );
	}
	else if( action == 5 && progress == 3 && !bleeding )
	{
		if( !MutationHasTool( player, 0x0F51, 0x0F52 ))
			socket.SysMessage( "You need a dagger in your backpack to extract the resonator." );
		else
		{
			// Claim before creation to prevent reentrant or repeated rewards.
			corpse.SetTag( "emberMutationState", 2 );
			var reward = CreateDFNItem( socket, player, "ember_mutation_resonator", 1, "ITEM", true );
			if( ValidateObject( reward ))
			{
				socket.SysMessage( "You extract a stabilized mutation resonator!" );
				return;
			}
			corpse.SetTag( "emberMutationState", 1 );
			socket.SysMessage( "The reward could not be created. Make room and try again." );
		}
	}
	if( instability >= mutationInstabilityLimit )
	{
		corpse.SetTag( "emberMutationState", 3 );
		socket.SysMessage( "The tissue collapses. The resonator is lost." );
		return;
	}
	ShowSurgery( player, corpse );
}
