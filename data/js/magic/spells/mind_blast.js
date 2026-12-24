/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 37: Mind Blast (script 637)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var targetTotal = Math.max( 1, target.intelligence + target.strength + target.dexterity );
	var casterTotal = Math.max( 1, caster.intelligence + caster.strength + caster.dexterity );
	var mindTarget = (( target.intelligence * 100 ) / targetTotal > ( caster.intelligence * 100 ) / casterTotal ) ? sourceChar : target;
	var mindDamage = TriggerEvent( 6005, "GetFinalSpellDamage", caster, mindTarget, mSpell );
	mindDamage = Math.min( mindDamage, Math.round( mindTarget.maxhp * 0.6 ), Math.floor( mSpell.baseDmg * 1.2 ));
	DoTempEffect( 0, sourceChar, mindTarget, 32, mindDamage, 0, 0 );
}

