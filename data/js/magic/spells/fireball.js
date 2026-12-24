/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 18: Fireball (script 618)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ScheduleSpellDamage", caster, sourceChar, target, mSpell, 5, false );
}

