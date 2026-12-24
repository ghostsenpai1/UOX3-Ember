/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 46: Mass Curse (script 646)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 46, mSpell, caster, targX, targY, targZ );
}

