#include "AtomicFile.h"

#include <chrono>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string_view>

namespace
{
int failures = 0;

void Expect( bool condition, std::string_view message )
{
	if( !condition )
	{
		std::cerr << "FAILED: " << message << '\n';
		++failures;
	}
}

auto ReadFile( const std::filesystem::path& path ) -> std::string
{
	std::ifstream input( path, std::ios::binary );
	return { std::istreambuf_iterator<char>( input ), std::istreambuf_iterator<char>() };
}

struct TemporaryDirectory
{
	std::filesystem::path path;

	TemporaryDirectory()
	{
		path = std::filesystem::temp_directory_path() /
			( "uox3-atomic-save-tests-" + std::to_string( std::chrono::steady_clock::now().time_since_epoch().count() ));
		std::filesystem::create_directories( path );
	}

	~TemporaryDirectory()
	{
		std::error_code ignored;
		std::filesystem::remove_all( path, ignored );
	}
};

void TestAtomicReplacement()
{
	TemporaryDirectory directory;
	const auto target = directory.path / "world.wsc";
	{
		std::ofstream initial( target, std::ios::binary );
		initial << "old world";
	}

	auto result = AtomicFile::CommitBatch({ { target, "new world" } });
	Expect( result.success, "atomic replacement succeeds" );
	Expect( result.filesCommitted == 1, "one file is committed" );
	Expect( ReadFile( target ) == "new world", "replacement contains the new snapshot" );
}

void TestStagingFailurePreservesExistingFiles()
{
	TemporaryDirectory directory;
	const auto existing = directory.path / "existing.wsc";
	{
		std::ofstream initial( existing, std::ios::binary );
		initial << "known good";
	}

	const auto unavailable = directory.path / "missing" / "world.wsc";
	auto result = AtomicFile::CommitBatch({ { existing, "must not commit" }, { unavailable, "fails" } });
	Expect( !result.success, "batch reports a staging failure" );
	Expect( result.filesCommitted == 0, "nothing commits when staging fails" );
	Expect( ReadFile( existing ) == "known good", "previous save remains intact" );
}

void TestAsynchronousCommit()
{
	TemporaryDirectory directory;
	const auto target = directory.path / "async.wsc";
	const std::string binarySnapshot( "background\0save", 15 );
	auto pending = AtomicFile::CommitBatchAsync({ { target, binarySnapshot } });
	const auto result = pending.get();
	Expect( result.success, "asynchronous batch succeeds" );
	Expect( ReadFile( target ) == binarySnapshot, "asynchronous batch commits binary snapshots" );
}
}

int main()
{
	TestAtomicReplacement();
	TestStagingFailurePreservesExistingFiles();
	TestAsynchronousCommit();

	if( failures != 0 )
	{
		std::cerr << failures << " atomic file test(s) failed\n";
		return 1;
	}

	std::cout << "Atomic file tests passed\n";
	return 0;
}
