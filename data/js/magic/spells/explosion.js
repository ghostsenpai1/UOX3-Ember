/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 43: Explosion (script 643)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ScheduleSpellDamage", caster, sourceChar, target, mSpell, 5, false );
}

