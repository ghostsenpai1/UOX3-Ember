/// <reference path="../../definitions.d.ts" />
// @ts-check

// Display engravings without replacing existing weapon tooltips or names.
function onTooltip( weapon )
{
	var inscription = weapon.GetTag( "VetWeaponInscription" );
	return inscription ? "Engraved: " + inscription : "";
}
