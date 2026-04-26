cmake_minimum_required(VERSION 3.14)
project(cp_analyzer CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(analyzer main.cpp)
target_include_directories(analyzer PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/third_party)
target_link_libraries(analyzer PRIVATE pthread)
target_compile_options(analyzer PRIVATE -O2)
