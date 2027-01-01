/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 35: Incognito (script 635)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var sock = caster.socket;
	if( caster.isIncognito || caster.isPolymorphed || caster.isDisguised || caster.id == 0x00b8 || caster.id == 0x00b7 )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( caster.isIncognito ? 1636
				: ( caster.isPolymorphed ? 1674 : ( caster.isDisguised ? 9232 : 1672 )), sock.language ));
		}
		return;
	}

	const form = TriggerEvent( 8039, "GetIncognitoForm" );
	if( !form ) return;
	const appearance = TriggerEvent( 8038, "GetRandomDisguiseAppearance", form.bodyId, form.canHaveBeard );
	if( !appearance ) return;
	caster.orgID = caster.id;
	caster.origName = caster.name;
	caster.id = form.bodyId;
	caster.SetRandomName( form.nameList );
	var hair = caster.FindItemLayer( 0x0b );
	if( ValidateObject( hair ))
	{
		caster.hairColour = hair.colour;
		caster.hairStyle = hair.id;
		if( appearance.hairStyle )
		{
			hair.id = appearance.hairStyle;
			hair.colour = appearance.hairColour;
		}
	}
	var beard = caster.FindItemLayer( 0x10 );
	if( ValidateObject( beard ))
	{
		caster.beardColour = beard.colour;
		caster.beardStyle = beard.id;
		if( appearance.beardStyle )
		{
			beard.id = appearance.beardStyle;
			beard.colour = appearance.beardColour;
		}
		else
		{
			beard.visible = 3;
		}
	}
	caster.isIncognito = true;
	caster.Refresh();
	DoTempEffect( 0, caster, caster, 19, 0, 0, 0 );
}

