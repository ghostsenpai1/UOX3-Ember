/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 55: Meteor Swarm (script 655)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 55, mSpell, caster, targX, targY, targZ );
}

