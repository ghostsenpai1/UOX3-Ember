#include "AtomicFile.h"

#include <atomic>
#include <cstdint>
#include <fstream>
#include <system_error>
#include <unordered_set>

#if defined( _WIN32 )
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#else
#include <unistd.h>
#endif

namespace AtomicFile
{
namespace
{
std::atomic<std::uint64_t> tempSequence{ 0 };

auto ProcessId() -> std::uint64_t
{
#if defined( _WIN32 )
	return static_cast<std::uint64_t>( GetCurrentProcessId() );
#else
	return static_cast<std::uint64_t>( getpid() );
#endif
}

auto TemporarySibling( const std::filesystem::path& target ) -> std::filesystem::path
{
	auto temporary = target;
	temporary += ".saving." + std::to_string( ProcessId() ) + "." + std::to_string( ++tempSequence );
	return temporary;
}

void RemoveTemporary( const std::filesystem::path& path )
{
	std::error_code ignored;
	std::filesystem::remove( path, ignored );
}

auto CommitTemporary( const std::filesystem::path& temporary, const std::filesystem::path& target, std::string& error ) -> bool
{
#if defined( _WIN32 )
	BOOL replaced = FALSE;
	std::error_code existsError;
	const bool targetExists = std::filesystem::exists( target, existsError );
	if( existsError )
	{
		error = existsError.message();
		return false;
	}
	if( targetExists )
	{
		replaced = ReplaceFileW( target.c_str(), temporary.c_str(), nullptr, REPLACEFILE_WRITE_THROUGH, nullptr, nullptr );
	}
	else
	{
		replaced = MoveFileExW( temporary.c_str(), target.c_str(), MOVEFILE_WRITE_THROUGH );
	}
	if( replaced == FALSE )
	{
		error = "Windows error " + std::to_string( GetLastError() );
		return false;
	}
	return true;
#else
	std::error_code ec;
	std::filesystem::rename( temporary, target, ec );
	if( ec )
	{
		error = ec.message();
		return false;
	}
	return true;
#endif
}
}

BatchResult CommitBatch( std::vector<PendingWrite> writes )
{
	BatchResult result;
	std::vector<std::filesystem::path> temporaryFiles;
	temporaryFiles.reserve( writes.size() );
	std::unordered_set<std::string> targets;

	for( const auto& write : writes )
	{
		const std::string targetKey = write.target.lexically_normal().generic_string();
		if( write.target.empty() || !targets.insert( targetKey ).second )
		{
			result.success = false;
			result.errors.push_back( "Invalid or duplicate save target: " + targetKey );
			break;
		}

		const auto temporary = TemporarySibling( write.target );
		std::ofstream output( temporary, std::ios::binary | std::ios::trunc );
		if( !output )
		{
			result.success = false;
			result.errors.push_back( "Unable to open temporary save file: " + temporary.string() );
			break;
		}

		output.write( write.data.data(), static_cast<std::streamsize>( write.data.size() ));
		output.flush();
		if( !output )
		{
			result.success = false;
			result.errors.push_back( "Unable to write temporary save file: " + temporary.string() );
			output.close();
			RemoveTemporary( temporary );
			break;
		}
		output.close();
		if( !output )
		{
			result.success = false;
			result.errors.push_back( "Unable to close temporary save file: " + temporary.string() );
			RemoveTemporary( temporary );
			break;
		}
		temporaryFiles.push_back( temporary );
	}

	if( !result.success )
	{
		for( const auto& temporary : temporaryFiles )
		{
			RemoveTemporary( temporary );
		}
		return result;
	}

	for( size_t i = 0; i < writes.size(); ++i )
	{
		std::string error;
		if( !CommitTemporary( temporaryFiles[i], writes[i].target, error ))
		{
			result.success = false;
			result.errors.push_back( "Unable to commit " + writes[i].target.string() + ": " + error );
			for( size_t pending = i; pending < temporaryFiles.size(); ++pending )
			{
				RemoveTemporary( temporaryFiles[pending] );
			}
			break;
		}
		++result.filesCommitted;
	}

	return result;
}

std::future<BatchResult> CommitBatchAsync( std::vector<PendingWrite> writes )
{
	return std::async( std::launch::async, [writes = std::move( writes )]() mutable
	{
		return CommitBatch( std::move( writes ));
	});
}
}
