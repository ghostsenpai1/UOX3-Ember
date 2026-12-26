const coreShardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
const VetRewardEnabled = true;

// Enforce the same eligibility rules when a veteran reward is equipped.
function onEquipAttempt( pEquipper, iEquipped )
{
	if( !iEquipped.GetTag( "VetRewardItem" ) && !iEquipped.GetTag( "vetRewardYear" ))
		return true;
	return TriggerEvent( 7602, "CanUseVeteranRewardItem", pEquipper, iEquipped ) !== false;
}

/** @type { ( myObj: BaseObject, pSocket: Socket ) => string } */
function onTooltip( vetRewardItem )
{
	var tooltipText = "";
	var vetReward = vetRewardItem.GetTag( "vetRewardYear" );
	var retouchColor = vetRewardItem.GetTag( "retouching" );

	// Handle vetRewardYear
	if( vetReward && VetRewardEnabled )
	{
		var indicator = "th";
		switch( vetReward )
		{
			case 1: indicator = "st"; break;
			case 2: indicator = "nd"; break;
			case 3: indicator = "rd"; break;
		}
		tooltipText = vetReward + indicator + " Year Veteran Reward";
	}

	// Handle retouching color
	if( retouchColor != null && coreShardEra >= EraStringToNum( "aos" ))
	{
		if( tooltipText != "" )
			tooltipText += "\n";

		tooltipText += "Mount Hue: " + retouchColor;
	}
	if( vetRewardItem.GetTag( "vetDecorationCannon" ))
	{
		if( tooltipText != "" )
			tooltipText += "\n";
		tooltipText += "Remaining Charges: " + Number( vetRewardItem.GetTag( "VetCannonCharges" ) || 0 );
	}
	if( vetRewardItem.GetTag( "vetEngravingTool" ))
	{
		if( tooltipText != "" )
			tooltipText += "\n";
		tooltipText += "Uses Remaining: " + vetRewardItem.usesLeft;
	}

	if( tooltipText != "" )
		vetRewardItem.SetTempTag( "tooltipSortOrder", 21 );

	return tooltipText;
}
