/// <reference path="../../definitions.d.ts" />
// @ts-check

const humilityVirtueEnabled = GetServerSetting( "HumilityVirtueEnabled" );

/** @type { ( myChar: Character, mySpeech: string ) => boolean } */
function onTalk( myChar, mySpeech )
{
	if( TriggerEvent( 8020, "Virtue_Enabled", 0 ) )
	{
		var lower = mySpeech.toLowerCase();

		if( lower.trim() === "lum lum lum" )
		{
			TriggerEvent( 8022, "Humility_ToggleHunt", myChar );
			return true;
		}
	}
	return true;
}
