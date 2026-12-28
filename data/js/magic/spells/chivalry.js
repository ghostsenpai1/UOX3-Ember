// Chivalry uses tithing and Chivalry skill, with karma-dependent benefits.
var areaCaster = null, areaSpell = 0, areaPower = 0, areaSucceeded = false;
function Effect( target, id, value, seconds ) { TriggerEvent( 6006, "SetEffect", target, id, value, seconds ); }
function Clear( target, id ) { TriggerEvent( 6006, "ClearEffect", target, id ); }
function CastSpell( caster, sourceChar, target, spell, x, y, z )
{
	if( !TriggerEvent( 6006, "IsAosSchoolEra" )) return;
	var skill = caster.skills.chivalry / 10;
	var karma = Math.max( 0, caster.karma ) / 1000;
	var duration = Math.max( 5, Math.floor( skill / 8 + karma ));
	switch( spell.id )
	{
		case 201:
			if( target.poison > 0 && RandomNumber( 0, 100 ) < Math.min( 100, skill + karma - 10 * target.poison ))
			{
				target.SetPoisoned( 0, 0, caster );
				caster.Damage( Math.max( 1, 12 - Math.floor( karma )), 5, null, false );
				TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
			}
			break;
		case 202:
			target.Heal( Math.max( 1, Math.floor( 5 + skill / 7 + karma )), caster );
			TriggerEvent( 6005, "FlagBeneficialCrime", caster, target ); break;
		case 203:
			var weapon = TriggerEvent( 6006, "WeaponInHand", caster );
			if( ValidateObject( weapon )) Effect( caster, 203, weapon.serial, duration ); break;
		case 204: CastArea( caster, 204, 5, skill + karma ); break;
		case 205: caster.stamina = caster.maxstamina; Effect( caster, 205, 1, duration ); break;
		case 206:
			Effect( caster, 206, -1, Math.max( 30, duration * 4 )); break;
		case 207: CastArea( caster, 207, 4, 8 + skill / 6 + karma ); break;
		case 208:
			if( CastArea( caster, 208, 4, skill + karma ))
			{
				caster.health = 1; caster.mana = 1; caster.stamina = 1;
			}
			break;
		case 209:
			for( var id of [102, 103, 105, 108, 111] ) Clear( target, id );
			for( var id of [1, 3, 4, 5, 12] ) target.ReverseTempEffect( id );
			TriggerEvent( 6005, "FlagBeneficialCrime", caster, target ); break;
		case 210: TriggerEvent( 632, "CastSpell", caster, sourceChar, target, spell, x, y, z ); break;
	}
}
function CastArea( caster, spell, range, power )
{
	areaCaster = caster; areaSpell = spell; areaPower = power; areaSucceeded = false;
	try { AreaCharacterFunction( "OnAreaTarget", caster, range, caster.socket ); return areaSucceeded; }
	finally { areaCaster = null; }
}
function OnAreaTarget( center, target )
{
	if( !ValidateObject( target ) || target == areaCaster || !areaCaster.CanSee( target )) return;
	if( areaSpell == 208 )
	{
		if( target.murderer || target.criminal || target.npc ) return;
		if( target.dead ) { target.Resurrect(); areaSucceeded = true; }
		else if( target.health < target.maxhp || target.poison > 0 )
		{
			target.health = target.maxhp;
			target.SetPoisoned( 0, 0, areaCaster ); areaSucceeded = true;
		}
		return;
	}
	if( !TriggerEvent( 6006, "IsEnemy", areaCaster, target )) return;
	if( areaSpell == 204 )
	{
		if( target.npc && target.isDispellable && RandomNumber( 0, 120 ) < areaPower ) target.Delete();
		else if( target.npc && target.aosSlayerGroup == 1 )
			TriggerEvent( 6005, "MagicDamage", target, Math.floor( areaPower / 5 ), areaCaster, target.socket, 6, false );
	}
	else if( areaSpell == 207 )
		TriggerEvent( 6005, "MagicDamage", target, Math.floor( areaPower ), areaCaster, target.socket, 6, false );
}
