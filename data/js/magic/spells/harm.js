/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 12: Harm (script 612)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ScheduleSpellDamage", caster, sourceChar, target, mSpell, 4, false );
}

