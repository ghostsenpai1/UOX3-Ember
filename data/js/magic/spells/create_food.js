/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 2: Create Food (script 602)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	caster.SpellMoveEffect( caster, mSpell );

	var foodItems = [
		"0x09d0", "0x09b7", "0x09f2", "0x097b", "0x0d1a",
		"0x09c9", "0x09eb", "0x09d2", "0x09c0", "0x097c"
	];
	var rndNum = RandomNumber( 0, foodItems.length - 1 );
	CreateDFNItem( caster.socket, caster, foodItems[rndNum], 1, "ITEM", true );
}

