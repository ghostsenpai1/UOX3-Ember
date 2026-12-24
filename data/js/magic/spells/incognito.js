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

	caster.orgID = caster.id;
	caster.origName = caster.name;
	var gender = RandomNumber( 0, 3 );
	caster.id = [0x0190, 0x0191, 0x025d, 0x025e][gender];
	caster.SetRandomName( String( gender + 1 ));
	var hairColour = RandomNumber( 0x044e, 0x047d );
	var hair = caster.FindItemLayer( 0x0b );
	if( ValidateObject( hair ))
	{
		caster.hairColour = hair.colour;
		caster.hairStyle = hair.id;
		var hairStyle = RandomNumber( 0, 9 );
		hair.id = hairStyle <= 2 ? 0x203b + hairStyle : 0x2044 + hairStyle - 3;
		hair.colour = hairColour;
	}
	var beard = caster.FindItemLayer( 0x10 );
	if( ValidateObject( beard ))
	{
		caster.beardColour = beard.colour;
		caster.beardStyle = beard.id;
		if( gender == 0 || gender == 2 )
		{
			var beardStyle = RandomNumber( 0, 6 );
			beard.id = beardStyle <= 3 ? 0x203e + beardStyle : 0x204b + beardStyle - 4;
			beard.colour = hairColour;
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

