// Anniversary items share the existing decoration placement system; unlike
// veteran rewards, they have no account-age requirement after distribution.
var anniversaryDecorationSettings = {
	ember_seventh_tapestry_deed: [ "aos", "eaa,eae", "eab:1:0|eaf:0:1", true, false ],
	ember_seventh_hearth_deed: [ "aos", "e31", "", false, false ],
	ember_eighth_healing_basin_deed: [ "ml", "30e1,30df", "30e2:1:0|30e0:0:1", false, true ]
};

function AnniversaryItemEra( item )
{
	var section = String( item.sectionID ).toLowerCase();
	if( section == "ember_seventh_sentinel_helm" ) return "se";
	if( section.indexOf( "ember_eighth_" ) == 0 ) return "ml";
	return "aos";
}

function AnniversaryItemEraAllowed( player, item )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( AnniversaryItemEra( item ))) return true;
	if( player.socket ) player.socket.SysMessage( "This anniversary reward is not available in the current shard era." );
	return false;
}

function onCreateDFN( item, objType )
{
	if( !ValidateObject( item ) || !item.isItem ) return;
	var section = String( item.sectionID ).toLowerCase();
	// Set the intended absolute resistance without overwriting other base armor stats.
	if( EraStringToNum( GetServerSetting( "ArmorCalculation" )) >= EraStringToNum( "aos" ) &&
		EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( AnniversaryItemEra( item )))
	{
		if( section == "ember_seventh_emberguard_leggings" ) item.resistHeat = 8;
		else if( section == "ember_seventh_sentinel_helm" ) item.def = 8;
		else if( section == "ember_eighth_spirit_helm" ) item.resistLightning = 8;
	}
	// CreateBaseScriptItem assigns a section after onCreateDFN, so set the
	// decoration section explicitly in its DFN to make this lookup stable.
	if( !Object.prototype.hasOwnProperty.call( anniversaryDecorationSettings, section )) return;
	var settings = anniversaryDecorationSettings[section];
	item.SetTag( "VetRewardRequiredEra", settings[0] );
	item.SetTag( "vetDecorationGraphics", settings[1] );
	if( settings[2] ) item.SetTag( "vetDecorationLayouts", settings[2] );
	if( settings[3] ) item.SetTag( "vetDecorationWall", 1 );
	if( settings[4] ) item.SetTag( "vetResourceKind", "bandages" );
}

function onEquipAttempt( player, item )
{
	return AnniversaryItemEraAllowed( player, item );
}

function onUseChecked( player, item )
{
	return AnniversaryItemEraAllowed( player, item );
}
