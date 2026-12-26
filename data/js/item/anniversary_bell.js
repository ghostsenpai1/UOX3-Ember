// A bell keeps its individual sound through world saves and restarts.
var birthdayBellSounds = [ 0x00f5, 0x01e3, 0x01f2, 0x0207 ];

function onCreateDFN( bell, objType )
{
	if( ValidateObject( bell ) && bell.isItem ) bell.SetTag( "EmberBirthdayBellSound", birthdayBellSounds[RandomNumber( 0, birthdayBellSounds.length - 1 )] );
}

function onUseChecked( player, bell )
{
	if( !ValidateObject( player ) || !player.socket || player.dead || !ValidateObject( bell )) return false;
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" )) return false;
	var owner = GetPackOwner( bell, 0 );
	if( !ValidateObject( owner ) || owner.serial != player.serial || !ValidateObject( player.pack )) return false;
	var parent = bell.container;
	for( var depth = 0; depth < 32 && ValidateObject( parent ) && parent.isItem; depth++ )
	{
		if( parent.serial == player.pack.serial )
		{
			var now = Date.now();
			if( now < Number( player.GetTempTag( "EmberBirthdayBellNext" ) || 0 )) return false;
			player.SetTempTag( "EmberBirthdayBellNext", String( now + 2000 ));
			var sound = Number( bell.GetTag( "EmberBirthdayBellSound" ));
			if( birthdayBellSounds.indexOf( sound ) == -1 )
			{
				sound = birthdayBellSounds[RandomNumber( 0, birthdayBellSounds.length - 1 )];
				bell.SetTag( "EmberBirthdayBellSound", sound );
			}
			player.SoundEffect( sound, true );
			return false;
		}
		parent = parent.container;
	}
	return false;
}
