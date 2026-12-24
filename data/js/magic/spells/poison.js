/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 20: Poison (script 620)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var poisonSkill = Math.floor(( caster.skills.magery + caster.skills.poisoning ) / 2 );
	var poisonLevel = 1;
	if( caster.InRange( target, 2 ))
	{
		if( poisonSkill >= 1000 )
			poisonLevel = RandomNumber( 1, 100 ) <= 5 ? 4 : 3;
		else if( poisonSkill > 701 )
			poisonLevel = 3;
		else if( poisonSkill > 301 )
			poisonLevel = 2;
	}
	if( TriggerEvent( 6000, "CheckResist", caster, target, 3 ) && poisonLevel > 1 )
	{
		--poisonLevel;
	}
	var duration = TriggerEvent( 6005, "GetPoisonDuration", poisonLevel );
	target.SetPoisoned( poisonLevel, duration * 1000, caster );
	if( WillResultInCriminal( caster, target ) && caster.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		caster.criminal = true;
	}
}

