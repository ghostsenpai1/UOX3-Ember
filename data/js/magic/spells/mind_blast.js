/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 37: Mind Blast (script 637)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( TriggerEvent( 6005, "IsAosCombatEra" ))
	{
		var baseDamage = Math.min( 60, Math.floor(( caster.skills.magery / 10 + caster.intelligence ) / 5 ));
		var damage = baseDamage + RandomNumber( 0, 4 );
		TriggerEvent( 6005, "ScheduleSpellImpact", sourceChar, target, mSpell.id, damage, 4, false );
		return;
	}
	var targetTotal = Math.max( 1, target.intelligence + target.strength + target.dexterity );
	var casterTotal = Math.max( 1, caster.intelligence + caster.strength + caster.dexterity );
	var mindTarget = (( target.intelligence * 100 ) / targetTotal > ( caster.intelligence * 100 ) / casterTotal ) ? sourceChar : target;
	var mindDamage = TriggerEvent( 6005, "GetFinalSpellDamage", caster, mindTarget, mSpell );
	mindDamage = Math.min( mindDamage, Math.round( mindTarget.maxhp * 0.6 ), Math.floor( mSpell.baseDmg * 1.2 ));
	TriggerEvent( 6005, "ScheduleSpellImpact", sourceChar, mindTarget, mSpell.id, mindDamage, 4, false );
}

