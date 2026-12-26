/// <reference path="../../definitions.d.ts" />
// @ts-check
function GetAosEquipmentAttribute( caster, property, cap )
{
	var coreEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	if( coreEra < EraStringToNum( "aos" ) || EraStringToNum( GetServerSetting( "ArmorCalculation" )) < EraStringToNum( "aos" ))
		return 0;

	var total = Math.max( 0, Number( caster[property]) || 0 );
	for( var layer = 1; layer <= 24; ++layer )
	{
		if( layer == 11 || layer == 16 || layer == 21 ) continue; // Hair, facial hair and backpack.
		if( layer == 9 && coreEra < EraStringToNum( "ml" )) continue;
		var item = caster.FindItemLayer( layer );
		if( ValidateObject( item ))
			total += Math.max( 0, Number( item[property]) || 0 );
	}
	return Math.min( cap, Math.floor( total ));
}

function GetSpellManaCost( caster, baseMana )
{
	var lmc = GetAosEquipmentAttribute( caster, "aosLowerManaCost", 40 );
	return Math.floor( baseMana * ( 100 - lmc ) / 100 );
}

// Roll once for the whole spell. The caller must use this result for both check and consumption.
function SkipSpellReagents( caster )
{
	var lrc = GetAosEquipmentAttribute( caster, "aosLowerReagentCost", 100 );
	return lrc >= 100 || ( lrc > 0 && RandomNumber( 1, 100 ) <= lrc );
}

function CheckReagents( mChar, mSpell )
{
	var anyItemID = 0xffff; // Match reagents by section ID instead of item ID
	for( var i = 0; i < mSpell.reagents.length; ++i )
	{
		var reagent = mSpell.reagents[i];
		var reagentCount = reagent.length > 2 ? mChar.ResourceCount( anyItemID, reagent[2], -1, reagent[0] ) : mChar.ResourceCount( anyItemID, -1, -1, reagent[0] );
		if( reagentCount < reagent[1] )
		{
			if( mChar.socket != null )
			{
				mChar.socket.SysMessage( GetDictionaryEntry( 702, mChar.socket.language )); // You do not have enough reagents to cast that spell.
			}
			return false;
		}
	}
	return true;
}

function DeleteReagents( mChar, mSpell )
{
	var anyItemID = 0xffff; // Match reagents by section ID instead of item ID
	for( var i = 0; i < mSpell.reagents.length; ++i )
	{
		var reagent = mSpell.reagents[i];
		if( reagent.length > 2 )
		{
			mChar.UseResource( reagent[1], anyItemID, reagent[2], -1, reagent[0] );
		}
		else
		{
			mChar.UseResource( reagent[1], anyItemID, -1, -1, reagent[0] );
		}
	}
}
