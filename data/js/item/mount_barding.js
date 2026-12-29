// Mount armor settings. Add profiles with their own deed section, body and mount art.
// New body/mount art pairs must also be defined in creatures.dfn and the mount table.
const mountBardingConfig = {
	enabled: true,
	minEra: "aos",
	applicationRange: 6,
	removalRange: 2,
	inspectionRange: 3,
	allowPlayerDamage: false,
	allowNpcDamage: true,
	allowEnvironmentalDamage: true,
	allowNpcRiders: false,
	limitAbsorptionToDurability: false,
	profiles: {
		swampDragon: {
			enabled: true,
			minEra: "aos",
			deedSection: "dragon_barding_deed",
			label: "Swamp dragon",
			body: 0x031a,
			armoredBody: 0x031f,
			mountArt: 0x3ebd,
			armoredMountArt: 0x3ebe,
			normal: { durability: 1000, absorption: 10 },
			exceptional: { durability: 2500, absorption: 20 }
		}
	}
};

function BardingEra( era )
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( era );
}

function BardingProfile( key )
{
	return Object.prototype.hasOwnProperty.call( mountBardingConfig.profiles, key ) ? mountBardingConfig.profiles[key] : null;
}

function BardingQuality( profile, exceptional )
{
	const quality = exceptional ? profile.exceptional : profile.normal;
	if( !quality || !Number.isInteger( quality.durability ) || quality.durability < 1 || quality.durability > 2147483647 ||
		!Number.isFinite( quality.absorption ) || quality.absorption < 0 || quality.absorption > 100 ) return null;
	return quality;
}

function IsBardingCraftEnabled( key )
{
	const profile = BardingProfile( key );
	return !!( mountBardingConfig.enabled && profile && profile.enabled && BardingEra( mountBardingConfig.minEra ) &&
		BardingEra( profile.minEra ) && BardingQuality( profile, false ) && BardingQuality( profile, true ));
}

function DeedProfileKey( deed )
{
	if( !ValidateObject( deed ) || !deed.isItem ) return "";
	for( const key of Object.keys( mountBardingConfig.profiles ))
		if( deed.sectionID.toLowerCase() == mountBardingConfig.profiles[key].deedSection.toLowerCase() ) return key;
	return "";
}

function BardingInPack( user, deed )
{
	if( !ValidateObject( user ) || !ValidateObject( deed ) || !deed.isItem || !ValidateObject( user.pack )) return false;
	let parent = deed.container;
	for( let i = 0; i < 64 && ValidateObject( parent ) && parent.isItem; ++i )
	{
		if( parent.serial == user.pack.serial ) return true;
		parent = parent.container;
	}
	return false;
}

function BardingReachable( user, mount, range )
{
	return !user.dead && !mount.dead && !mount.mounted && !mount.stabled && user.worldnumber == mount.worldnumber &&
		user.instanceID == mount.instanceID && user.InRange( mount, range ) && user.CanSee( mount );
}

function BardingOwned( user, mount )
{
	return mount.npc && mount.tamed && ValidateObject( mount.owner ) && mount.owner.serial == user.serial;
}

function onUseChecked( user, deed )
{
	if( !user.socket || user.dead ) return false;
	if( !IsBardingCraftEnabled( DeedProfileKey( deed )))
		user.socket.SysMessage( "This mount armor is not available in this era." );
	else if( !BardingInPack( user, deed ))
		user.socket.SysMessage( "The barding deed must be in your backpack." );
	else
	{
		user.SetTempTag( "MountBardingDeed", deed.serial );
		user.socket.CustomTarget( 0, "Select the mount you wish to armor." );
	}
	return false;
}

function onCallback0( socket, target )
{
	const user = socket.currentChar;
	if( !ValidateObject( user )) return;
	const serial = Number( user.GetTempTag( "MountBardingDeed" ));
	user.SetTempTag( "MountBardingDeed", null );
	if( socket.GetByte( 11 ) == 255 || !serial ) return;
	const deed = CalcItemFromSer( serial );
	const key = DeedProfileKey( deed );
	if( !IsBardingCraftEnabled( key ) || !BardingInPack( user, deed )) return;
	const profile = BardingProfile( key );
	if( !ValidateObject( target ) || !target.isChar || !BardingOwned( user, target ) ||
		!BardingReachable( user, target, mountBardingConfig.applicationRange ))
	{
		socket.SysMessage( "You must target a nearby, living mount that you own and are not riding." );
		return;
	}
	if( target.GetTag( "MountBardingProfile" ) || target.id != profile.body || target.orgID != profile.body )
	{
		socket.SysMessage( "This mount cannot wear that barding, or is already armored." );
		return;
	}
	const exceptional = deed.rank == 10;
	const quality = BardingQuality( profile, exceptional );
	if( !quality ) return;
	target.SetTag( "MountBardingProfile", key );
	target.SetTag( "MountBardingHP", quality.durability );
	target.SetTag( "MountBardingMaxHP", quality.durability );
	target.SetTag( "MountBardingExceptional", exceptional ? 1 : 0 );
	target.SetTag( "MountBardingOriginalBody", target.id );
	target.SetTag( "MountBardingOriginalHue", target.colour );
	target.SetTag( "MountBardingOriginalMountArt", profile.mountArt );
	if( deed.isMarkedByMaker && deed.creator ) target.SetTag( "MountBardingCrafter", deed.creator );
	target.AddScriptTrigger( 7710 );
	target.id = target.orgID = profile.armoredBody;
	target.colour = target.orgSkin = deed.colour;
	target.Refresh();
	deed.Delete();
	socket.SysMessage( "You fit the barding to your mount." );
}

function ClearMountBarding( mount, mountItem, rider )
{
	const originalBody = Number( mount.GetTag( "MountBardingOriginalBody" ));
	const originalHue = Number( mount.GetTag( "MountBardingOriginalHue" ));
	const originalArt = Number( mount.GetTag( "MountBardingOriginalMountArt" ));
	if( originalBody > 0 ) mount.id = mount.orgID = originalBody;
	mount.colour = mount.orgSkin = originalHue;
	for( const key of ["Profile", "HP", "MaxHP", "Exceptional", "OriginalBody", "OriginalHue", "OriginalMountArt", "Crafter"] )
		mount.SetTag( "MountBarding" + key, null );
	if( ValidateObject( mountItem ))
	{
		if( originalArt > 0 ) mountItem.id = originalArt;
		mountItem.colour = originalHue;
		mountItem.Refresh();
		if( ValidateObject( rider )) rider.Refresh();
	}
	else mount.Refresh();
}

function TryRemoveMountBarding( user, mount, bladeSerial )
{
	if( !mount.GetTag( "MountBardingProfile" )) return false;
	const blade = bladeSerial ? CalcItemFromSer( bladeSerial ) : null;
	const bladeOwner = ValidateObject( blade ) ? GetPackOwner( blade, 0 ) : null;
	if( !ValidateObject( bladeOwner ) || bladeOwner.serial != user.serial )
	{
		if( user.socket ) user.socket.SysMessage( "You must still have the blade with you." );
		return true;
	}
	if( !BardingOwned( user, mount ) || !BardingReachable( user, mount, mountBardingConfig.removalRange ))
	{
		if( user.socket ) user.socket.SysMessage( "You can only remove barding from your own nearby, unmounted pet." );
		return true;
	}
	// Removing armor destroys it; it cannot be reapplied as a fresh deed.
	ClearMountBarding( mount, null, null );
	if( user.socket ) user.socket.SysMessage( "You cut away the mount's barding." );
	return true;
}

function onMountedDamage( rider, mount, mountItem, attacker, damage, damageType )
{
	const key = String( mount.GetTag( "MountBardingProfile" ) || "" );
	if( !IsBardingCraftEnabled( key ) || ( rider.npc && !mountBardingConfig.allowNpcRiders )) return -1;
	const profile = BardingProfile( key );
	if( mount.dead || mount.id != profile.armoredBody || mountItem.id != profile.armoredMountArt ) return -1;
	if( ValidateObject( attacker ) ? ( attacker.npc ? !mountBardingConfig.allowNpcDamage : !mountBardingConfig.allowPlayerDamage ) :
		!mountBardingConfig.allowEnvironmentalDamage ) return -1;
	const quality = BardingQuality( profile, Number( mount.GetTag( "MountBardingExceptional" )) == 1 );
	const hp = Number( mount.GetTag( "MountBardingHP" ));
	if( !quality || !Number.isFinite( hp )) return -1;
	if( hp <= 0 )
	{
		ClearMountBarding( mount, mountItem, rider );
		return -1;
	}
	let absorbed = Math.floor( damage * quality.absorption / 100 );
	if( mountBardingConfig.limitAbsorptionToDurability ) absorbed = Math.min( hp, absorbed );
	if( absorbed <= 0 ) return -1;
	if( hp <= absorbed )
	{
		ClearMountBarding( mount, mountItem, rider );
		if( rider.socket ) rider.socket.SysMessage( "Your mount's barding has been destroyed!" );
	}
	else mount.SetTag( "MountBardingHP", hp - absorbed );
	return damage - absorbed;
}

function InspectMountBarding( user, mount )
{
	if( !mount.GetTag( "MountBardingProfile" ) || !BardingEra( mountBardingConfig.minEra )) return false;
	if( !user.socket || !BardingReachable( user, mount, mountBardingConfig.inspectionRange )) return true;
	if( !user.CheckSkill( 4, 0, user.skillCaps.armslore ))
		user.socket.SysMessage( "You are not certain about the condition of the barding." );
	else
	{
		const hp = Number( mount.GetTag( "MountBardingHP" ));
		const max = Number( mount.GetTag( "MountBardingMaxHP" ));
		const condition = Math.max( 0, Math.min( 4, Math.floor( 4 * hp / Math.max( 1, max ))));
		user.socket.SysMessage( ["The barding is severely damaged.", "The barding is badly worn.", "The barding is worn.", "The barding is in good condition.", "The barding is like new."][condition] );
	}
	return true;
}

function onTooltip( obj )
{
	if( obj.isItem )
	{
		const key = DeedProfileKey( obj );
		if( !IsBardingCraftEnabled( key )) return "";
		const exceptional = obj.rank == 10;
		const quality = BardingQuality( BardingProfile( key ), exceptional );
		return ( exceptional ? "Exceptional" : "Normal" ) + " barding | Durability: " + quality.durability + " | Damage absorption: " + quality.absorption + "%";
	}
	const key = String( obj.GetTag( "MountBardingProfile" ) || "" );
	if( !IsBardingCraftEnabled( key )) return "";
	const exceptional = Number( obj.GetTag( "MountBardingExceptional" )) == 1;
	const quality = BardingQuality( BardingProfile( key ), exceptional );
	let description = ( exceptional ? "Exceptional" : "Normal" ) + " barding | Durability: " + obj.GetTag( "MountBardingHP" ) + "/" + obj.GetTag( "MountBardingMaxHP" ) + " | Damage absorption: " + quality.absorption + "%";
	const crafterSerial = Number( obj.GetTag( "MountBardingCrafter" ));
	if( crafterSerial )
	{
		const crafter = CalcCharFromSer( crafterSerial );
		if( ValidateObject( crafter )) description += " | Crafted by " + crafter.name;
	}
	return description;
}
