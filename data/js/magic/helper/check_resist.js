/// <reference path="../../definitions.d.ts" />
// @ts-check
// Helper function to calculate spell resist
function CheckResist( sourceChar, targetChar, spellCircle )
{
	// Perform a skill check for magic resistance
	var resistSuccess = targetChar.CheckSkill( 26, 80*spellCircle, 800+(80*spellCircle) );
	var targetSocket = targetChar.socket;

	if( ValidateObject( sourceChar ) )
	{
		// Check which is higher between user's normal resist chance and a fallback value
		// To ensure user always has a chance of resisting, however small their resist skill (except at 0)
		var targetMagicResist = targetChar.skills.magicresistance + ( targetChar.race.magicResistance * 10 );
		var defaultChance =  targetMagicResist / 5;
		var resistChance = targetMagicResist - ((( sourceChar.skills.magery - 20 ) / 5 ) + ( spellCircle * 5 ));
		if( defaultChance > resistChance )
		{
			resistChance = defaultChance;
		}

		if( RandomNumber( 1, 100) < resistChance / 10 )
		{
			if( targetSocket )
			{
				targetSocket.SysMessage( GetDictionaryEntry( 699, targetSocket.language ));
			}
			resistSuccess = true;
		}
		else
		{
			resistSuccess = false;
		}
	}
	else
	{
		if( resistSuccess )
		{
			if( targetSocket )
			{
				targetSocket.SysMessage( GetDictionaryEntry( 699, targetSocket.language ));
			}
		}
	}
	return resistSuccess;
}
// AoS stat spells use Evaluate Intelligence and the target's actual stats.
function AosStatOffset( caster, target, stat, curse, train )
{
	if( curse && train )
		target.CheckSkill( 26, 0, Math.max( 1000, target.skillCaps.magicresistance ));
	var percent = Math.max( 0, ( curse ? 8 : 1 ) + caster.skills.evaluatingintel / 100 -
		( curse ? target.skills.magicresistance / 100 : 0 ));
	var value = stat == 0 ? target.actualStrength : ( stat == 1 ? target.actualDexterity : target.actualIntelligence );
	return Math.min( 255, Math.ceil( value * percent / 100 ));
}
