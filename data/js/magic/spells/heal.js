/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 4: Heal (script 604)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.npc )
	{
		target = caster;
	}

	var mMagery = caster.skills.magery;
	var baseHealing = Math.round( RandomNumber( mSpell.baseDmg / 2, mSpell.baseDmg ));
	var bonus = ( mMagery / 500 ) + ( mMagery / 100 );
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ))
        target.Heal( Math.floor(( bonus != 0 ) ? ( baseHealing + bonus ) : baseHealing ), caster );
    else
        target.health += ( bonus != 0 ) ? ( baseHealing + bonus ) : baseHealing;

	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

