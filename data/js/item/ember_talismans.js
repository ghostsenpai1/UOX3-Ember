// All persistent properties live on the item, including its remaining charges.
var talismanProfiles = {
	ember_talisman_smith: { skill: 7, success: 15, exceptional: 10, label: "Blacksmithing" },
	ember_talisman_weaver: { skill: 34, success: 15, exceptional: 10, label: "Tailoring" },
	ember_talisman_woodworker: { skill: 11, success: 15, exceptional: 10, label: "Carpentry" },
	ember_talisman_alchemist: { skill: 0, success: 15, exceptional: 10, label: "Alchemy" },
	ember_talisman_bowyer: { skill: 8, success: 15, exceptional: 10, label: "Bowcraft" },
	ember_talisman_cartographer: { skill: 12, success: 15, exceptional: 10, label: "Cartography" },
	ember_talisman_cook: { skill: 13, success: 15, exceptional: 10, label: "Cooking" },
	ember_talisman_scribe: { skill: 23, success: 15, exceptional: 10, label: "Inscription" },
	ember_talisman_tinker: { skill: 37, success: 15, exceptional: 10, label: "Tinkering" },
	ember_talisman_cleansing: { action: "cure", charges: 10, delay: 60, label: "Poison cleansing" },
	ember_talisman_foundry: { action: "ingots", charges: 10, delay: 120, label: "Summon 10 iron ingots" },
	ember_talisman_grove: { action: "boards", charges: 10, delay: 120, label: "Summon 10 boards" },
	ember_talisman_bearhunter: { killerBody: 0x00d3, killer: 20, label: "Black bear damage" },
	ember_talisman_bearward: { wardBody: 0x00d3, ward: 20, label: "Black bear protection" },
	ember_talisman_companion: { action: "companion", charges: 10, delay: 600, label: "Summon a woodland companion" }
};

function TalismanEraAllowed( player )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "ml" )) return true;
	if( player.socket ) player.socket.SysMessage( "Talismans require the Mondain's Legacy era." );
	return false;
}

function onCreateDFN( item, objType )
{
	var section = String( item.sectionID ).toLowerCase();
	var random = section == "ember_talisman_random";
	if( random )
	{
		var profiles = Object.keys( talismanProfiles );
		section = profiles[RandomNumber( 0, profiles.length - 1 )];
	}
	var profile = talismanProfiles[section];
	if( !profile ) return;
	item.SetTag( "EmberTalisman", 1 );
	item.SetTag( "EmberTalismanProfile", section );
	item.SetTag( "EmberTalismanCraftSkill", profile.skill === undefined ? -1 : profile.skill );
	item.SetTag( "EmberTalismanSuccess", random && profile.success ? RandomNumber( 5, 25 ) : ( profile.success || 0 ));
	item.SetTag( "EmberTalismanExceptional", random && profile.exceptional ? RandomNumber( 5, 25 ) : ( profile.exceptional || 0 ));
	item.SetTag( "EmberTalismanKillerBody", profile.killerBody || -1 );
	item.SetTag( "EmberTalismanKiller", profile.killer || 0 );
	item.SetTag( "EmberTalismanWardBody", profile.wardBody || -1 );
	item.SetTag( "EmberTalismanWard", profile.ward || 0 );
	item.SetTag( "EmberTalismanCharges", profile.charges || 0 );
	if( random ) item.name = "Talisman of " + profile.label;
}

function onEquipAttempt( player, item )
{
	return TalismanEraAllowed( player );
}

function TalismanSupply( player, section )
{
	var pack = player.pack;
	if( !ValidateObject( pack )) return false;
	var resource = CreateDFNItem( null, null, section, 10, "ITEM", false, 0xffff, player.worldnumber, player.instanceID );
	if( !ValidateObject( resource )) return false;
	try
	{
		var weight = resource.weight * resource.amount;
		if( pack.totalItemCount + 1 > pack.maxItems || pack.weight + weight > pack.weightMax || player.weight + weight > player.weightMax * 100 ) throw new Error( "Not enough room" );
		resource.container = pack;
		if( !ValidateObject( resource.container ) || resource.container.serial != pack.serial ) throw new Error( "Placement failed" );
		resource.PlaceInPack( false );
		return true;
	}
	catch( error )
	{
		if( ValidateObject( resource )) resource.Delete();
		return false;
	}
}

function TalismanCompanion( player, item )
{
	var previous = Number( item.GetTag( "EmberTalismanSummon" ));
	if( previous > 0 && ValidateObject( CalcCharFromSer( previous ))) return false;
	var offsets = [[1,0],[-1,0],[0,1],[0,-1]];
	for( var i = 0; i < offsets.length; i++ )
	{
		var x = player.x + offsets[i][0], y = player.y + offsets[i][1], z = player.z;
		if( DoesDynamicBlock( x, y, z, player.worldnumber, player.instanceID, false, false, false, false ) ||
			DoesStaticBlock( x, y, z, player.worldnumber, false ) ||
			DoesMapBlock( x, y, z, player.worldnumber, false, false, false, false )) continue;
		var summoned = SpawnNPC( "rabbit", x, y, z, player.worldnumber, player.instanceID, false );
		if( !ValidateObject( summoned )) return false;
		TriggerEvent( 6005, "FinishSummon", player, summoned, true, true, null, null );
		if( !ValidateObject( summoned )) return false;
		if( !ValidateObject( summoned.owner ) || summoned.owner.serial != player.serial ) { summoned.Delete(); return false; }
		summoned.SetTimer( Timer.SUMMONTIME, 600000 );
		item.SetTag( "EmberTalismanSummon", summoned.serial );
		return true;
	}
	return false;
}

function onUseChecked( player, item )
{
	if( !ValidateObject( player ) || !player.socket || player.dead || !TalismanEraAllowed( player )) return false;
	var equipped = player.FindItemLayer( 0x09 );
	if( !ValidateObject( equipped ) || equipped.serial != item.serial )
	{
		player.socket.SysMessage( "You must wear the talisman to use its power." );
		return false;
	}
	var profile = talismanProfiles[String( item.GetTag( "EmberTalismanProfile" ))];
	if( !profile || !profile.action )
	{
		player.socket.SysMessage( "This talisman grants its bonus while worn." );
		return false;
	}
	var charges = Number( item.GetTag( "EmberTalismanCharges" ));
	if( !Number.isFinite( charges ) || charges <= 0 ) { player.socket.SysMessage( "This talisman has no charges remaining." ); return false; }
	var now = Date.now();
	if( Number( item.GetTag( "EmberTalismanReadyAt" )) > now ) { player.socket.SysMessage( "The talisman is still recovering." ); return false; }
	if( profile.action == "cure" )
	{
		if( !player.poison ) { player.socket.SysMessage( "You are not poisoned." ); return false; }
		player.SetPoisoned( 0, 0 );
	}
	else if( profile.action == "companion" )
	{
		if( !TalismanCompanion( player, item )) { player.socket.SysMessage( "The companion could not be summoned." ); return false; }
	}
	else if( !TalismanSupply( player, profile.action == "ingots" ? "0x1bf2" : "0x1bd7" ))
	{
		player.socket.SysMessage( "There is not enough room for the summoned supplies." );
		return false;
	}
	item.SetTag( "EmberTalismanCharges", charges - 1 );
	item.SetTag( "EmberTalismanReadyAt", String( now + profile.delay * 1000 ));
	player.StaticEffect( 0x373a, 0, 15 );
	player.SoundEffect( 0x01e0, true );
	item.Refresh();
	return false;
}

function onTooltip( item )
{
	var profile = talismanProfiles[String( item.GetTag( "EmberTalismanProfile" ))];
	if( !profile ) return "Talisman";
	var text = profile.label;
	if( profile.skill !== undefined ) text += " | Success: +" + item.GetTag( "EmberTalismanSuccess" ) + "% | Exceptional: +" + item.GetTag( "EmberTalismanExceptional" ) + "%";
	if( profile.killer ) text += " | +" + profile.killer + "%";
	if( profile.ward ) text += " | " + profile.ward + "%";
	if( profile.action ) text += " | Charges: " + item.GetTag( "EmberTalismanCharges" ) + " | Cooldown: " + profile.delay + " seconds";
	return text;
}
