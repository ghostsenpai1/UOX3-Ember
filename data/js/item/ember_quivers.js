// Quiver contents and projectile consumption are enforced by the core.
var quiverProfiles = {
	ember_quiver_base: 0,
	ember_quiver: 0,
	ember_ranger_quiver: 10,
	ember_flame_quiver: 0,
	ember_frost_quiver: 0,
	ember_storm_quiver: 0,
	ember_blight_quiver: 0,
	ember_eighth_quiver: 20
};

function onCreateDFN( item, objType )
{
	var section = String( item.sectionID ).toLowerCase();
	if( !Object.prototype.hasOwnProperty.call( quiverProfiles, section )) return;
	item.SetTag( "EmberQuiver", 1 );
	item.SetTag( "EmberQuiverSave", quiverProfiles[section] );
}

function onEquipAttempt( player, item )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "ml" )) return true;
	if( player.socket ) player.socket.SysMessage( "Quivers require the Mondain's Legacy era." );
	return false;
}

function onTooltip( item )
{
	var text = "Capacity: 500 matching arrows or bolts";
	var saving = Number( item.GetTag( "EmberQuiverSave" ));
	if( saving > 0 ) text += " | Ammunition conservation: " + saving + "%";
	return text;
}
