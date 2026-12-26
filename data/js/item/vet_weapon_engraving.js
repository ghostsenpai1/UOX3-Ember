/// <reference path="../definitions.d.ts" />
// @ts-check

// Keep the engraving separate from the weapon name and combat properties.
// The inscription is stored on the weapon and displayed by a tooltip script.
function IsEngravingToolUsable( pUser, tool )
{
	return ValidateObject( pUser ) && !pUser.dead && ValidateObject( tool ) &&
		tool.GetTag( "vetEngravingTool" ) && GetPackOwner( tool, 0 ) == pUser &&
		TriggerEvent( 7602, "CanUseVeteranRewardItem", pUser, tool ) !== false;
}

function onUseChecked( pUser, tool )
{
	if( !pUser.socket || !IsEngravingToolUsable( pUser, tool ))
		return false;
	if( tool.usesLeft <= 0 )
	{
		pUser.socket.SysMessage( "There are no charges left on this engraving tool." );
		return false;
	}
	pUser.SetTempTag( "VetEngravingTool", tool.serial );
	pUser.socket.CustomTarget( 0, "Select a weapon in your backpack to engrave." );
	return false;
}

function IsEngravableWeapon( pUser, weapon )
{
	return ValidateObject( weapon ) && weapon.isItem && GetPackOwner( weapon, 0 ) == pUser &&
		TriggerEvent( 2500, "GetWeaponType", null, weapon.id ) != "WRESTLING";
}

function onCallback0( socket, target )
{
	var pUser = socket.currentChar;
	var tool = CalcItemFromSer( Number( pUser.GetTempTag( "VetEngravingTool" )));
	if( !IsEngravingToolUsable( pUser, tool ) || tool.usesLeft <= 0 || !IsEngravableWeapon( pUser, target ))
		return;
	pUser.SetTempTag( "VetEngravingWeapon", target.serial );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 380, 170, 2600 );
	gump.AddText( 20, 20, 1152, "Enter an inscription (64 characters maximum)." );
	gump.AddTextEntryLimited( 20, 55, 340, 25, 1152, 0, 0, String( target.GetTag( "VetWeaponInscription" ) || "" ), 64 );
	gump.AddButton( 20, 105, 4005, 4007, 1, 0, 1 );
	gump.AddText( 55, 105, 1152, "Engrave" );
	gump.AddButton( 190, 105, 4017, 4019, 1, 0, 0 );
	gump.AddText( 225, 105, 1152, "Cancel" );
	gump.Send( socket );
	gump.Free();
}

function onGumpPress( socket, button, gumpData )
{
	var pUser = socket.currentChar;
	var tool = CalcItemFromSer( Number( pUser.GetTempTag( "VetEngravingTool" )));
	var weapon = CalcItemFromSer( Number( pUser.GetTempTag( "VetEngravingWeapon" )));
	pUser.SetTempTag( "VetEngravingTool", null );
	pUser.SetTempTag( "VetEngravingWeapon", null );
	if( button != 1 || !IsEngravingToolUsable( pUser, tool ) || tool.usesLeft <= 0 || !IsEngravableWeapon( pUser, weapon ))
		return;
	// Prevent markup and control characters from escaping into item properties.
	var text = String( gumpData.getEdit( 0 ) || "" ).replace( /[<>\x00-\x1f\x7f]/g, "" ).substring( 0, 64 );
	if( text == String( weapon.GetTag( "VetWeaponInscription" ) || "" ))
		return;
	weapon.SetTag( "VetWeaponInscription", text || null );
	if( text )
		weapon.AddScriptTrigger( 7615 );
	else
		weapon.RemoveScriptTrigger( 7615 );
	tool.usesLeft--;
	weapon.Refresh();
	tool.Refresh();
}
